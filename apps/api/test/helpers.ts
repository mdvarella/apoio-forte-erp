import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/bootstrap';
import { seedPermissions, seedRoles } from '../prisma/seed';

export const PASSWORD = 'SenhaForte2026';
let hash: string | undefined;
export const prisma = new PrismaClient();

export async function bootApp(): Promise<INestApplication> {
  const app = await createApp({ logger: false });
  await app.init();
  return app;
}

/** TRUNCATE não dispara triggers de linha: permitido apenas no banco de testes. */
export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE audit_logs, sessions, user_roles, role_permissions, roles, users, branches, companies, organizations, permissions RESTART IDENTITY CASCADE',
  );
  await seedPermissions(prisma);
}

export async function makeOrg(slug: string) {
  const org = await prisma.organization.create({ data: { slug, name: `Org ${slug}` } });
  const roles = await seedRoles(org.id, prisma);
  const admin = await makeUser(org.id, `admin@${slug}.test`, [{ roleId: roles.ADMIN }]);
  return { org, roles, admin };
}

export async function makeUser(organizationId: string, email: string, roles: { roleId: string; companyId?: string; branchId?: string }[]) {
  hash ??= await bcrypt.hash(PASSWORD, 4);
  return prisma.user.create({ data: { organizationId, email, name: email.split('@')[0].padEnd(3, 'x'), passwordHash: hash, roles: { create: roles } } });
}

export async function login(app: INestApplication, email: string, password = PASSWORD): Promise<string> {
  const r = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password }).expect(200);
  return r.body.accessToken as string;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export const company = (cnpj = '11222333000181', name = 'Apoio Forte Teste') => ({ legalName: `${name} Ltda`, tradeName: name, cnpj });
