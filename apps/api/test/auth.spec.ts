import { INestApplication } from '@nestjs/common';
import { authenticator } from 'otplib';
import request from 'supertest';
import { auth, bootApp, login, makeOrg, PASSWORD, prisma, resetDb } from './helpers';

describe('Autenticação (SEC-001..006)', () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication['getHttpServer']>;
  beforeAll(async () => { app = await bootApp(); http = app.getHttpServer(); });
  afterAll(async () => { await app.close(); });
  beforeEach(async () => { await resetDb(); await makeOrg('acme'); });

  it('login válido emite token, cookies httpOnly e registra auditoria', async () => {
    const r = await request(http).post('/api/auth/login').send({ email: 'ADMIN@acme.test', password: PASSWORD }).expect(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.refreshToken).toBeUndefined();
    const cookies = ([] as string[]).concat(r.headers['set-cookie'] ?? []);
    expect(cookies.some((c) => c.startsWith('af_at=') && /HttpOnly/i.test(c) && /SameSite=Strict/i.test(c))).toBe(true);
    expect(cookies.some((c) => c.startsWith('af_rt=') && /Path=\/api\/auth/.test(c))).toBe(true);
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_LOGIN' } })).toBe(1);
    const me = await request(http).get('/api/auth/me').set(auth(r.body.accessToken)).expect(200);
    expect(me.body.email).toBe('admin@acme.test');
    expect(me.body.permissions).toContain('admin.users.write');
    expect(me.body.passwordHash).toBeUndefined();
  });

  it('mensagem genérica para e-mail inexistente e senha errada (anti-enumeração)', async () => {
    const a = await request(http).post('/api/auth/login').send({ email: 'nao@existe.test', password: 'x' }).expect(401);
    const b = await request(http).post('/api/auth/login').send({ email: 'admin@acme.test', password: 'errada' }).expect(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it('bloqueia a conta após 5 tentativas e recusa até a senha correta', async () => {
    for (let i = 0; i < 5; i++) await request(http).post('/api/auth/login').send({ email: 'admin@acme.test', password: 'errada' }).expect(401);
    await request(http).post('/api/auth/login').send({ email: 'admin@acme.test', password: PASSWORD }).expect(401);
    const u = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@acme.test' } });
    expect(u.lockedUntil!.getTime()).toBeGreaterThan(Date.now());
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_ACCOUNT_LOCKED' } })).toBe(1);
  });

  it('rejeita requisição sem token e token adulterado', async () => {
    await request(http).get('/api/companies').expect(401);
    const t = await login(app, 'admin@acme.test');
    await request(http).get('/api/companies').set(auth(t.slice(0, -2) + 'xx')).expect(401);
  });

  it('logout invalida o access token imediatamente', async () => {
    const t = await login(app, 'admin@acme.test');
    await request(http).post('/api/auth/logout').set(auth(t)).expect(204);
    await request(http).get('/api/auth/me').set(auth(t)).expect(401);
  });

  it('refresh rotaciona o token; reuso do token antigo revoga todas as sessões', async () => {
    const agent = request.agent(http);
    await agent.post('/api/auth/login').send({ email: 'admin@acme.test', password: PASSWORD }).expect(200);
    const session = await prisma.session.findFirstOrThrow();
    // Integração (sem cookie): usa o token pelo corpo.
    const raw = 'token-desconhecido';
    await request(http).post('/api/auth/refresh').send({ refreshToken: raw }).expect(401);

    // Navegador: refresh por cookie exige cabeçalho anti-CSRF.
    await agent.post('/api/auth/refresh').expect(401);
    const r1 = await agent.post('/api/auth/refresh').set('X-Requested-With', 'XMLHttpRequest').expect(200);
    expect(r1.body.accessToken).toBeTruthy();
    const old = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(old.revokedReason).toBe('rotated');
    expect(await prisma.session.count({ where: { revokedAt: null } })).toBe(1);
  });

  it('detecta reuso de refresh token por corpo da requisição', async () => {
    // Cria uma sessão e obtém o refresh token pelo fluxo de integração.
    const agent = request.agent(http);
    const loginRes = await agent.post('/api/auth/login').send({ email: 'admin@acme.test', password: PASSWORD }).expect(200);
    const rt = ([] as string[]).concat(loginRes.headers['set-cookie']).find((c) => c.startsWith('af_rt='))!.split(';')[0].slice(6);
    const first = await request(http).post('/api/auth/refresh').send({ refreshToken: rt }).expect(200);
    expect(first.body.refreshToken).toBeTruthy();
    await request(http).post('/api/auth/refresh').send({ refreshToken: rt }).expect(401);
    expect(await prisma.session.count({ where: { revokedAt: null } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'AUTH_REFRESH_REUSE_DETECTED' } })).toBe(1);
    await request(http).post('/api/auth/refresh').send({ refreshToken: first.body.refreshToken }).expect(401);
  });

  it('CSRF: mutação autenticada por cookie exige X-Requested-With', async () => {
    const agent = request.agent(http);
    await agent.post('/api/auth/login').send({ email: 'admin@acme.test', password: PASSWORD }).expect(200);
    await agent.get('/api/auth/me').expect(200);
    await agent.post('/api/companies').send({}).expect(403);
    await agent.post('/api/companies').set('X-Requested-With', 'XMLHttpRequest').send({}).expect(400);
  });

  it('MFA TOTP: configurar, ativar, exigir no login e validar código', async () => {
    const t = await login(app, 'admin@acme.test');
    const setup = await request(http).post('/api/auth/mfa/setup').set(auth(t)).expect(201);
    expect(setup.body.otpauthUrl).toContain('otpauth://totp/');
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@acme.test' } });
    expect(stored.mfaSecretEnc).not.toContain(setup.body.secret);
    await request(http).post('/api/auth/mfa/enable').set(auth(t)).send({ code: '000000' }).expect(400);
    await request(http).post('/api/auth/mfa/enable').set(auth(t)).send({ code: authenticator.generate(setup.body.secret) }).expect(204);

    const step1 = await request(http).post('/api/auth/login').send({ email: 'admin@acme.test', password: PASSWORD }).expect(200);
    expect(step1.body.mfaRequired).toBe(true);
    expect(step1.body.accessToken).toBeUndefined();
    await request(http).post('/api/auth/mfa/verify').send({ mfaToken: step1.body.mfaToken, code: '123456' }).expect(401);
    const ok = await request(http).post('/api/auth/mfa/verify').send({ mfaToken: step1.body.mfaToken, code: authenticator.generate(setup.body.secret) }).expect(200);
    expect(ok.body.accessToken).toBeTruthy();
    // Token de etapa MFA não serve como access token.
    await request(http).get('/api/auth/me').set(auth(step1.body.mfaToken)).expect(401);
  });

  it('troca de senha exige senha atual, valida política e encerra outras sessões', async () => {
    const t1 = await login(app, 'admin@acme.test');
    const t2 = await login(app, 'admin@acme.test');
    await request(http).post('/api/auth/change-password').set(auth(t1)).send({ currentPassword: 'errada', newPassword: 'NovaSenhaForte2026' }).expect(400);
    await request(http).post('/api/auth/change-password').set(auth(t1)).send({ currentPassword: PASSWORD, newPassword: 'fraca' }).expect(400);
    await request(http).post('/api/auth/change-password').set(auth(t1)).send({ currentPassword: PASSWORD, newPassword: 'NovaSenhaForte2026' }).expect(204);
    await request(http).get('/api/auth/me').set(auth(t1)).expect(200);
    await request(http).get('/api/auth/me').set(auth(t2)).expect(401);
    await login(app, 'admin@acme.test', 'NovaSenhaForte2026');
  });

  it('health check é público', async () => {
    const r = await request(http).get('/api/health').expect(200);
    expect(r.body.database).toBe('up');
  });
});
