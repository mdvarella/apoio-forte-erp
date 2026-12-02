/**
 * Seed de desenvolvimento.
 *  - Sempre: catálogo de permissões.
 *  - SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD: organização APOIO FORTE + perfis + administrador.
 *  - --demo: organização de DEMONSTRAÇÃO separada, com dados claramente fictícios (is_demo = true).
 */
import { PrismaClient } from '@prisma/client';
import { seedDemo, seedOrg, seedPermissions } from '../src/bootstrap/seed-core';

export { seedPermissions, seedRoles } from '../src/bootstrap/seed-core';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  await seedPermissions(prisma);
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await seedOrg(prisma, { slug: 'apoio-forte', name: 'APOIO FORTE', isDemo: false, adminEmail: adminEmail.toLowerCase(), adminPassword, adminName: 'Administrador' });
    console.log(`Organização APOIO FORTE pronta. Administrador: ${adminEmail}`);
  } else {
    console.log('SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD não definidos: organização real não criada.');
  }
  if (process.argv.includes('--demo')) {
    await seedDemo(prisma);
    console.log('Demonstração LOCAL: admin@demo.apoioforte.local / DemoApoioForte2026 (dados FICTÍCIOS).');
  }
}

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
}
