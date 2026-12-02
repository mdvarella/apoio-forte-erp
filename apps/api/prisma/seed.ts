/**
 * Seed reprodutível.
 *  - Sempre: catálogo de permissões.
 *  - Organização inicial + perfis padrão + administrador (credenciais via variáveis de ambiente).
 *  - --demo: organização de DEMONSTRAÇÃO separada, com dados claramente fictícios (is_demo = true).
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_ROLES, PERMISSIONS } from '@af/shared';

const prisma = new PrismaClient();

export async function seedPermissions(db: PrismaClient = prisma): Promise<void> {
  for (const [code, description] of Object.entries(PERMISSIONS)) {
    await db.permission.upsert({ where: { code }, update: { description, module: code.split('.')[0] }, create: { code, description, module: code.split('.')[0] } });
  }
}

export async function seedRoles(organizationId: string, db: PrismaClient = prisma): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  for (const [code, def] of Object.entries(DEFAULT_ROLES)) {
    const role = await db.role.upsert({
      where: { organizationId_code: { organizationId, code } },
      update: {},
      create: { organizationId, code, name: def.name, description: def.description, isSystem: true, permissions: { create: def.permissions.map((p) => ({ permissionCode: p })) } },
    });
    ids[code] = role.id;
  }
  return ids;
}

async function seedOrg(opts: { slug: string; name: string; isDemo: boolean; adminEmail: string; adminPassword: string; adminName: string }) {
  const org = await prisma.organization.upsert({ where: { slug: opts.slug }, update: {}, create: { slug: opts.slug, name: opts.name, isDemo: opts.isDemo } });
  const roles = await seedRoles(org.id);
  const existing = await prisma.user.findUnique({ where: { email: opts.adminEmail } });
  if (!existing) {
    await prisma.user.create({
      data: {
        organizationId: org.id, name: opts.adminName, email: opts.adminEmail,
        passwordHash: await bcrypt.hash(opts.adminPassword, 12),
        roles: { create: [{ roleId: roles.ADMIN }] },
      },
    });
  }
  return { org, roles };
}

async function seedDemo(): Promise<void> {
  const { org, roles } = await seedOrg({
    slug: 'demo', name: '[DEMONSTRAÇÃO] Grupo Apoio Forte', isDemo: true,
    adminEmail: 'admin@demo.apoioforte.local', adminPassword: 'DemoApoioForte2026', adminName: 'Administrador (demo)',
  });
  // CNPJs válidos apenas pelo algoritmo de dígito verificador — FICTÍCIOS.
  const companies = [
    { cnpj: '11222333000181', legalName: '[DEMO] Apoio Forte Locações Ltda', tradeName: '[DEMO] Apoio Forte Locações' },
    { cnpj: '45723174000110', legalName: '[DEMO] Apoio Forte Máquinas e Equipamentos S.A.', tradeName: '[DEMO] Apoio Forte Máquinas' },
  ];
  const created = [];
  for (const c of companies) {
    created.push(await prisma.company.upsert({
      where: { organizationId_cnpj: { organizationId: org.id, cnpj: c.cnpj } },
      update: {},
      create: { ...c, organizationId: org.id, email: 'contato@demo.apoioforte.local', address: { city: 'São Paulo', state: 'SP' } },
    }));
  }
  const branches = [
    { companyId: created[0].id, code: 'SP01', name: '[DEMO] Matriz São Paulo', address: { city: 'São Paulo', state: 'SP' } },
    { companyId: created[0].id, code: 'MG01', name: '[DEMO] Filial Belo Horizonte', address: { city: 'Belo Horizonte', state: 'MG' } },
    { companyId: created[1].id, code: 'GO01', name: '[DEMO] Filial Goiânia', address: { city: 'Goiânia', state: 'GO' } },
  ];
  const createdBranches = [];
  for (const b of branches) {
    createdBranches.push(await prisma.branch.upsert({ where: { companyId_code: { companyId: b.companyId, code: b.code } }, update: {}, create: { ...b, organizationId: org.id } }));
  }
  const demoUsers = [
    { email: 'diretor@demo.apoioforte.local', name: 'Diretora (demo)', role: 'DIRETOR', companyId: null, branchId: null },
    { email: 'gerente.mg@demo.apoioforte.local', name: 'Gerente BH (demo)', role: 'GERENTE', companyId: created[0].id, branchId: createdBranches[1].id },
    { email: 'auditor@demo.apoioforte.local', name: 'Auditor (demo)', role: 'AUDITOR', companyId: null, branchId: null },
  ];
  const hash = await bcrypt.hash('DemoApoioForte2026', 12);
  for (const u of demoUsers) {
    if (await prisma.user.findUnique({ where: { email: u.email } })) continue;
    await prisma.user.create({
      data: { organizationId: org.id, email: u.email, name: u.name, passwordHash: hash, roles: { create: [{ roleId: roles[u.role], companyId: u.companyId, branchId: u.branchId }] } },
    });
  }
  console.log('Demonstração: login admin@demo.apoioforte.local / DemoApoioForte2026 (dados FICTÍCIOS).');
}

async function main(): Promise<void> {
  await seedPermissions();
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await seedOrg({ slug: 'apoio-forte', name: 'APOIO FORTE', isDemo: false, adminEmail: adminEmail.toLowerCase(), adminPassword, adminName: 'Administrador' });
    console.log(`Organização APOIO FORTE pronta. Administrador: ${adminEmail}`);
  } else {
    console.log('SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD não definidos: organização real não criada.');
  }
  if (process.argv.includes('--demo')) await seedDemo();
}

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
}
