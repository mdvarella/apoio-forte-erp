import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, bootApp, company, login, makeOrg, makeUser, prisma, resetDb } from './helpers';

describe('Empresas, filiais, isolamento multiempresa e RBAC', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let acme: Awaited<ReturnType<typeof makeOrg>>;
  let other: Awaited<ReturnType<typeof makeOrg>>;
  let tA: string;
  let tB: string;

  beforeAll(async () => { app = await bootApp(); http = app.getHttpServer(); });
  afterAll(async () => { await app.close(); });
  beforeEach(async () => {
    await resetDb();
    acme = await makeOrg('acme');
    other = await makeOrg('other');
    tA = await login(app, 'admin@acme.test');
    tB = await login(app, 'admin@other.test');
  });

  it('cria empresa com CNPJ normalizado, audita e rejeita CNPJ inválido/duplicado', async () => {
    const r = await request(http).post('/api/companies').set(auth(tA)).send(company('11.222.333/0001-81')).expect(201);
    expect(r.body.cnpj).toBe('11222333000181');
    expect(r.body.version).toBe(0);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { entity: 'company', action: 'CREATE' } });
    expect(log.entityId).toBe(r.body.id);
    expect(log.organizationId).toBe(acme.org.id);

    const bad = await request(http).post('/api/companies').set(auth(tA)).send(company('11.222.333/0001-00')).expect(400);
    expect(bad.body.errors[0]).toMatchObject({ field: 'cnpj', message: 'CNPJ inválido' });
    await request(http).post('/api/companies').set(auth(tA)).send(company()).expect(409);
    // Mesmo CNPJ em outra organização é permitido (SaaS multi-tenant).
    await request(http).post('/api/companies').set(auth(tB)).send(company()).expect(201);
  });

  it('isolamento: organização B não lê, lista nem altera dados da organização A', async () => {
    const c = (await request(http).post('/api/companies').set(auth(tA)).send(company()).expect(201)).body;
    await request(http).get(`/api/companies/${c.id}`).set(auth(tB)).expect(404);
    await request(http).patch(`/api/companies/${c.id}`).set(auth(tB)).send({ tradeName: 'Hack', version: 0 }).expect(404);
    await request(http).post('/api/branches').set(auth(tB)).send({ companyId: c.id, code: 'X1', name: 'Invasora' }).expect(422);
    const list = await request(http).get('/api/companies').set(auth(tB)).expect(200);
    expect(list.body.total).toBe(0);
    const audit = await request(http).get('/api/audit-logs').set(auth(tB)).expect(200);
    expect(audit.body.data.every((l: { organizationId: string }) => l.organizationId === other.org.id)).toBe(true);
  });

  it('concorrência otimista: versão desatualizada retorna 409; atualizações paralelas → apenas uma vence', async () => {
    const c = (await request(http).post('/api/companies').set(auth(tA)).send(company()).expect(201)).body;
    const [r1, r2] = await Promise.all([
      request(http).patch(`/api/companies/${c.id}`).set(auth(tA)).send({ tradeName: 'Versão A', version: 0 }),
      request(http).patch(`/api/companies/${c.id}`).set(auth(tA)).send({ tradeName: 'Versão B', version: 0 }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const final = await prisma.company.findUniqueOrThrow({ where: { id: c.id } });
    expect(final.version).toBe(1);
    expect(await prisma.auditLog.count({ where: { entity: 'company', action: 'UPDATE' } })).toBe(1);
  });

  it('filiais: código único por empresa; inativação da empresa exige filiais inativas', async () => {
    const c = (await request(http).post('/api/companies').set(auth(tA)).send(company()).expect(201)).body;
    const b = (await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c.id, code: 'sp01', name: 'Matriz' }).expect(201)).body;
    expect(b.code).toBe('SP01');
    await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c.id, code: 'SP01', name: 'Duplicada' }).expect(409);
    await request(http).post(`/api/companies/${c.id}/deactivate`).set(auth(tA)).send({ version: 0 }).expect(409);
    await request(http).post(`/api/branches/${b.id}/deactivate`).set(auth(tA)).send({ version: 0 }).expect(200);
    const off = await request(http).post(`/api/companies/${c.id}/deactivate`).set(auth(tA)).send({ version: 0 }).expect(200);
    expect(off.body.active).toBe(false);
    await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c.id, code: 'RJ01', name: 'Nova' }).expect(409);
    const list = await request(http).get('/api/companies').set(auth(tA)).expect(200);
    expect(list.body.total).toBe(0);
    const all = await request(http).get('/api/companies?includeInactive=true').set(auth(tA)).expect(200);
    expect(all.body.total).toBe(1);
  });

  it('RBAC: perfil sem permissão recebe 403; escopo por filial restringe a visão', async () => {
    const c1 = (await request(http).post('/api/companies').set(auth(tA)).send(company('11222333000181', 'Empresa Um')).expect(201)).body;
    const c2 = (await request(http).post('/api/companies').set(auth(tA)).send(company('45723174000110', 'Empresa Dois')).expect(201)).body;
    const b1 = (await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c1.id, code: 'A', name: 'Filial A' }).expect(201)).body;
    await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c1.id, code: 'B', name: 'Filial B' }).expect(201);
    await request(http).post('/api/branches').set(auth(tA)).send({ companyId: c2.id, code: 'C', name: 'Filial C' }).expect(201);

    await makeUser(acme.org.id, 'op@acme.test', [{ roleId: acme.roles.OPERACIONAL }]);
    const tOp = await login(app, 'op@acme.test');
    await request(http).get('/api/companies').set(auth(tOp)).expect(403);
    await request(http).post('/api/branches').set(auth(tOp)).send({ companyId: c1.id, code: 'Z', name: 'Z' }).expect(403);
    await request(http).get('/api/audit-logs').set(auth(tOp)).expect(403);

    await makeUser(acme.org.id, 'gerente@acme.test', [{ roleId: acme.roles.GERENTE, companyId: c1.id, branchId: b1.id }]);
    const tG = await login(app, 'gerente@acme.test');
    const branches = await request(http).get('/api/branches').set(auth(tG)).expect(200);
    expect(branches.body.data.map((b: { code: string }) => b.code)).toEqual(['A']);
    const companies = await request(http).get('/api/companies').set(auth(tG)).expect(200);
    expect(companies.body.data.map((c: { id: string }) => c.id)).toEqual([c1.id]);
    await request(http).get(`/api/companies/${c2.id}`).set(auth(tG)).expect(404);
  });

  it('banco de dados impede exclusão física e alteração da trilha de auditoria', async () => {
    const c = (await request(http).post('/api/companies').set(auth(tA)).send(company()).expect(201)).body;
    await expect(prisma.company.delete({ where: { id: c.id } })).rejects.toThrow(/não permitida/);
    const log = await prisma.auditLog.findFirstOrThrow();
    await expect(prisma.auditLog.update({ where: { id: log.id }, data: { action: 'X' } })).rejects.toThrow(/não permitida/);
    await expect(prisma.auditLog.delete({ where: { id: log.id } })).rejects.toThrow(/não permitida/);
  });

  it('auditoria não registra segredos', async () => {
    await request(http).post('/api/users').set(auth(tA)).send({ name: 'Fulano Teste', email: 'fulano@acme.test', password: 'SenhaForte2026X', roles: [{ roleId: acme.roles.COMERCIAL }] }).expect(201);
    const logs = await prisma.auditLog.findMany({ where: { entity: 'user' } });
    expect(JSON.stringify(logs)).not.toMatch(/SenhaForte2026X|\$2[aby]\$/);
  });
});
