import { runBootstrap } from '../src/cli/bootstrap';
import { prisma, resetDb } from './helpers';

describe('Carga inicial de produção (bootstrap)', () => {
  beforeEach(resetDb);

  it('é idempotente e cria organização, 13 perfis e administrador', async () => {
    const env = { SEED_ADMIN_EMAIL: 'Admin@ApoioForte.com.br', SEED_ADMIN_PASSWORD: 'SenhaForteProd2026' };
    await runBootstrap(env, prisma);
    await runBootstrap(env, prisma);
    const org = await prisma.organization.findUniqueOrThrow({ where: { slug: 'apoio-forte' } });
    expect(org.isDemo).toBe(false);
    expect(await prisma.role.count({ where: { organizationId: org.id } })).toBe(13);
    expect(await prisma.user.count({ where: { email: 'admin@apoioforte.com.br' } })).toBe(1);
  });

  it('recusa senha fraca e a senha pública da demonstração', async () => {
    await expect(runBootstrap({ SEED_ADMIN_EMAIL: 'a@b.com', SEED_ADMIN_PASSWORD: 'fraca' }, prisma)).rejects.toThrow(/SEED_ADMIN_PASSWORD/);
    await expect(runBootstrap({ SEED_DEMO_PASSWORD: 'DemoApoioForte2026' }, prisma)).rejects.toThrow(/senha pública/);
  });

  it('demonstração usa a senha informada', async () => {
    await runBootstrap({ SEED_DEMO_PASSWORD: 'OutraSenhaDemo2026' }, prisma);
    const demo = await prisma.organization.findUniqueOrThrow({ where: { slug: 'demo' } });
    expect(demo.isDemo).toBe(true);
  });
});
