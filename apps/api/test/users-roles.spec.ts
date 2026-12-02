import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, bootApp, login, makeOrg, makeUser, prisma, resetDb } from './helpers';

describe('Usuários e perfis (BR-IAM)', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let acme: Awaited<ReturnType<typeof makeOrg>>;
  let tA: string;

  beforeAll(async () => { app = await bootApp(); http = app.getHttpServer(); });
  afterAll(async () => { await app.close(); });
  beforeEach(async () => {
    await resetDb();
    acme = await makeOrg('acme');
    tA = await login(app, 'admin@acme.test');
  });

  const newUser = (roleId: string, extra: object = {}) => ({ name: 'Maria Silva', email: 'maria@acme.test', password: 'SenhaForte2026', roles: [{ roleId, ...extra }], ...extra });

  it('cria usuário, valida senha forte e e-mail único', async () => {
    await request(http).post('/api/users').set(auth(tA)).send({ ...newUser(acme.roles.COMERCIAL), password: 'fraca' }).expect(400);
    const r = await request(http).post('/api/users').set(auth(tA)).send(newUser(acme.roles.COMERCIAL)).expect(201);
    expect(r.body.passwordHash).toBeUndefined();
    expect(r.body.roles[0].role.code).toBe('COMERCIAL');
    await request(http).post('/api/users').set(auth(tA)).send(newUser(acme.roles.COMERCIAL)).expect(409);
    await login(app, 'maria@acme.test');
  });

  it('impede escalonamento de privilégio: gestor de usuários sem todas as permissões não atribui ADMIN', async () => {
    const role = await request(http).post('/api/roles').set(auth(tA)).send({ code: 'RH', name: 'RH', permissions: ['admin.users.read', 'admin.users.write'] }).expect(201);
    await makeUser(acme.org.id, 'rh@acme.test', [{ roleId: role.body.id }]);
    const tRh = await login(app, 'rh@acme.test');
    await request(http).post('/api/users').set(auth(tRh)).send(newUser(acme.roles.ADMIN)).expect(403);
    await request(http).post('/api/users').set(auth(tRh)).send(newUser(acme.roles.DIRETOR)).expect(403);
    await request(http).post('/api/users').set(auth(tRh)).send(newUser(acme.roles.CLIENTE)).expect(201);
    // Também não pode criar perfil com permissões que não possui.
    await request(http).post('/api/roles').set(auth(tRh)).send({ code: 'X', name: 'X', permissions: ['audit.logs.read'] }).expect(403);
  });

  it('não permite alterar os próprios perfis nem se inativar', async () => {
    const me = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@acme.test' } });
    await request(http).patch(`/api/users/${me.id}`).set(auth(tA)).send({ roles: [{ roleId: acme.roles.ADMIN }], version: me.version }).expect(403);
    await request(http).post(`/api/users/${me.id}/deactivate`).set(auth(tA)).send({ version: me.version }).expect(400);
  });

  it('inativação revoga sessões; reset de senha exige nova autenticação', async () => {
    const u = (await request(http).post('/api/users').set(auth(tA)).send(newUser(acme.roles.COMERCIAL)).expect(201)).body;
    const tU = await login(app, 'maria@acme.test');
    await request(http).post(`/api/users/${u.id}/deactivate`).set(auth(tA)).send({ version: u.version }).expect(200);
    await request(http).get('/api/auth/me').set(auth(tU)).expect(401);
    await request(http).post('/api/auth/login').send({ email: 'maria@acme.test', password: 'SenhaForte2026' }).expect(401);
    await request(http).post(`/api/users/${u.id}/reactivate`).set(auth(tA)).send({ version: u.version + 1 }).expect(200);
    await request(http).post(`/api/users/${u.id}/reset-password`).set(auth(tA)).send({ password: 'OutraSenha2026X' }).expect(204);
    await login(app, 'maria@acme.test', 'OutraSenha2026X');
  });

  it('atribuição com escopo valida que a filial pertence à empresa', async () => {
    const c1 = await prisma.company.create({ data: { organizationId: acme.org.id, cnpj: '11222333000181', legalName: 'Um Ltda', tradeName: 'Um' } });
    const c2 = await prisma.company.create({ data: { organizationId: acme.org.id, cnpj: '45723174000110', legalName: 'Dois Ltda', tradeName: 'Dois' } });
    const b2 = await prisma.branch.create({ data: { organizationId: acme.org.id, companyId: c2.id, code: 'B2', name: 'B2' } });
    await request(http).post('/api/users').set(auth(tA)).send({ ...newUser(acme.roles.GERENTE), roles: [{ roleId: acme.roles.GERENTE, companyId: c1.id, branchId: b2.id }] }).expect(422);
    await request(http).post('/api/users').set(auth(tA)).send({ ...newUser(acme.roles.GERENTE), roles: [{ roleId: acme.roles.GERENTE, companyId: c2.id, branchId: b2.id }] }).expect(201);
  });

  it('perfil Administrador é protegido; demais perfis editáveis e auditados', async () => {
    await request(http).patch(`/api/roles/${acme.roles.ADMIN}`).set(auth(tA)).send({ permissions: [], version: 0 }).expect(409);
    await request(http).patch(`/api/roles/${acme.roles.COMERCIAL}`).set(auth(tA)).send({ permissions: ['dashboard.overview.read'], version: 0 }).expect(200);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { entity: 'role', action: 'UPDATE' } });
    expect((log.after as { permissions: string[] }).permissions).toEqual(['dashboard.overview.read']);
    const catalog = await request(http).get('/api/permissions').set(auth(tA)).expect(200);
    expect(catalog.body.length).toBeGreaterThan(5);
  });

  it('painel retorna apenas indicadores reais', async () => {
    const r = await request(http).get('/api/dashboard/overview').set(auth(tA)).expect(200);
    expect(r.body.kpis).toMatchObject({ companies: 0, branches: 0, users: 1, logins7d: 1 });
  });
});
