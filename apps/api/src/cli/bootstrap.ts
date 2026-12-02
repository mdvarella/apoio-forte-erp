/**
 * Carga inicial de produção/homologação (idempotente). Executado dentro da imagem da API:
 *   node dist/cli/bootstrap.js
 *
 * Variáveis:
 *   SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD  → cria a organização APOIO FORTE, os 13 perfis e o administrador
 *   SEED_DEMO_PASSWORD (opcional)          → cria também a organização de DEMONSTRAÇÃO (dados fictícios)
 * Senhas devem vir de um cofre de segredos; nunca são registradas em log.
 */
import 'reflect-metadata';
import { PrismaClient } from '@prisma/client';
import { passwordSchema } from '@af/shared';
import { LOCAL_DEMO_PASSWORD, seedDemo, seedOrg, seedPermissions } from '../bootstrap/seed-core';

function requireStrong(name: string, value: string | undefined): string {
  const r = passwordSchema.safeParse(value ?? '');
  if (!r.success) throw new Error(`${name} inválida: ${r.error.issues[0].message}`);
  return r.data;
}

export async function runBootstrap(env: NodeJS.ProcessEnv, db: PrismaClient): Promise<string[]> {
  const done: string[] = [];
  await seedPermissions(db);
  done.push('catálogo de permissões');

  const email = env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    const password = requireStrong('SEED_ADMIN_PASSWORD', env.SEED_ADMIN_PASSWORD);
    await seedOrg(db, { slug: 'apoio-forte', name: 'APOIO FORTE', isDemo: false, adminEmail: email, adminPassword: password, adminName: 'Administrador' });
    done.push(`organização APOIO FORTE e administrador ${email}`);
  }

  if (env.SEED_DEMO_PASSWORD) {
    const demo = requireStrong('SEED_DEMO_PASSWORD', env.SEED_DEMO_PASSWORD);
    if (demo === LOCAL_DEMO_PASSWORD) throw new Error('SEED_DEMO_PASSWORD não pode ser a senha pública de desenvolvimento.');
    await seedDemo(db, demo);
    done.push('organização de DEMONSTRAÇÃO');
  }
  return done;
}

if (require.main === module) {
  const db = new PrismaClient();
  runBootstrap(process.env, db)
    .then((done) => console.log(`Carga inicial concluída: ${done.join('; ')}.`))
    .catch((e: Error) => { console.error(`Falha na carga inicial: ${e.message}`); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
