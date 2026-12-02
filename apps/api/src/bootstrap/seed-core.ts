/**
 * Carga inicial idempotente, usada tanto pelo seed de desenvolvimento (prisma/seed.ts)
 * quanto pelo comando de produção (src/cli/bootstrap.ts).
 */
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_ROLES, PERMISSIONS } from '@af/shared';

export async function seedPermissions(db: PrismaClient): Promise<void> {
  for (const [code, description] of Object.entries(PERMISSIONS)) {
    await db.permission.upsert({ where: { code }, update: { description, module: code.split('.')[0] }, create: { code, description, module: code.split('.')[0] } });
  }
}

export async function seedRoles(organizationId: string, db: PrismaClient): Promise<Record<string, string>> {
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

export async function seedOrg(db: PrismaClient, opts: { slug: string; name: string; isDemo: boolean; adminEmail: string; adminPassword: string; adminName: string }) {
  const org = await db.organization.upsert({ where: { slug: opts.slug }, update: {}, create: { slug: opts.slug, name: opts.name, isDemo: opts.isDemo } });
  const roles = await seedRoles(org.id, db);
  const existing = await db.user.findUnique({ where: { email: opts.adminEmail } });
  if (!existing) {
    await db.user.create({
      data: {
        organizationId: org.id, name: opts.adminName, email: opts.adminEmail,
        passwordHash: await bcrypt.hash(opts.adminPassword, 12),
        roles: { create: [{ roleId: roles.ADMIN }] },
      },
    });
  }
  return { org, roles };
}

/** Senha padrão da demonstração: SOMENTE para uso local. Ambientes publicados devem informar outra senha. */
export const LOCAL_DEMO_PASSWORD = 'DemoApoioForte2026';

export async function seedDemo(db: PrismaClient, password: string = LOCAL_DEMO_PASSWORD): Promise<void> {
  const { org, roles } = await seedOrg(db, {
    slug: 'demo', name: '[DEMONSTRAÇÃO] Grupo Apoio Forte', isDemo: true,
    adminEmail: 'admin@demo.apoioforte.local', adminPassword: password, adminName: 'Administrador (demo)',
  });
  // CNPJs válidos apenas pelo algoritmo de dígito verificador — FICTÍCIOS.
  const companies = [
    { cnpj: '11222333000181', legalName: '[DEMO] Apoio Forte Locações Ltda', tradeName: '[DEMO] Apoio Forte Locações' },
    { cnpj: '45723174000110', legalName: '[DEMO] Apoio Forte Máquinas e Equipamentos S.A.', tradeName: '[DEMO] Apoio Forte Máquinas' },
  ];
  const created = [];
  for (const c of companies) {
    created.push(await db.company.upsert({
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
    createdBranches.push(await db.branch.upsert({ where: { companyId_code: { companyId: b.companyId, code: b.code } }, update: {}, create: { ...b, organizationId: org.id } }));
  }
  const demoUsers = [
    { email: 'diretor@demo.apoioforte.local', name: 'Diretora (demo)', role: 'DIRETOR', companyId: null, branchId: null },
    { email: 'gerente.mg@demo.apoioforte.local', name: 'Gerente BH (demo)', role: 'GERENTE', companyId: created[0].id, branchId: createdBranches[1].id },
    { email: 'auditor@demo.apoioforte.local', name: 'Auditor (demo)', role: 'AUDITOR', companyId: null, branchId: null },
  ];
  const hash = await bcrypt.hash(password, 12);
  for (const u of demoUsers) {
    if (await db.user.findUnique({ where: { email: u.email } })) continue;
    await db.user.create({
      data: { organizationId: org.id, email: u.email, name: u.name, passwordHash: hash, roles: { create: [{ roleId: roles[u.role], companyId: u.companyId, branchId: u.branchId }] } },
    });
  }
}

