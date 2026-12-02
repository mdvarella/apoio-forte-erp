import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { PERMISSIONS, roleCreateSchema, roleUpdateSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { AuditService } from '../audit/audit.service';
import { assertVersionUpdated } from '../common/optimistic';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  catalog() {
    return Object.entries(PERMISSIONS).map(([code, description]) => ({ code, description, module: code.split('.')[0] }));
  }

  async list(ctx: AccessContext) {
    const roles = await this.prisma.role.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { name: 'asc' },
      include: { permissions: { select: { permissionCode: true } }, _count: { select: { userRoles: true } } },
    });
    return roles.map(({ permissions, _count, ...r }) => ({ ...r, permissions: permissions.map((p) => p.permissionCode), assignments: _count.userRoles }));
  }

  private assertCanGrant(ctx: AccessContext, perms: string[]): void {
    const missing = perms.filter((p) => !ctx.orgWide.has(p));
    if (missing.length) throw new ForbiddenException(`Você não pode conceder permissões que não possui: ${missing.join(', ')}`);
  }

  async create(ctx: AccessContext, input: z.infer<typeof roleCreateSchema>) {
    if (!ctx.isOrgWide('admin.roles.write')) throw new ForbiddenException('Requer perfil com abrangência de organização.');
    this.assertCanGrant(ctx, input.permissions);
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: { organizationId: ctx.organizationId, code: input.code, name: input.name, description: input.description, permissions: { create: input.permissions.map((p) => ({ permissionCode: p })) } },
      });
      await this.audit.record(tx, ctx, { action: 'CREATE', entity: 'role', entityId: role.id, after: { ...role, permissions: input.permissions } });
      return role;
    });
  }

  async update(ctx: AccessContext, id: string, input: z.infer<typeof roleUpdateSchema>) {
    if (!ctx.isOrgWide('admin.roles.write')) throw new ForbiddenException('Requer perfil com abrangência de organização.');
    const before = await this.prisma.role.findFirst({ where: { id, organizationId: ctx.organizationId }, include: { permissions: true } });
    if (!before) throw new NotFoundException('Perfil não encontrado.');
    if (before.code === 'ADMIN') throw new ConflictException('O perfil Administrador é protegido e não pode ser alterado.');
    if (input.permissions) this.assertCanGrant(ctx, input.permissions);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.role.updateMany({
        where: { id, organizationId: ctx.organizationId, version: input.version },
        data: { name: input.name, description: input.description, version: { increment: 1 } },
      });
      assertVersionUpdated(count, true);
      if (input.permissions) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        await tx.rolePermission.createMany({ data: input.permissions.map((p) => ({ roleId: id, permissionCode: p })) });
      }
      const after = await tx.role.findUniqueOrThrow({ where: { id }, include: { permissions: true } });
      await this.audit.record(tx, ctx, {
        action: 'UPDATE', entity: 'role', entityId: id,
        before: { ...before, permissions: before.permissions.map((p) => p.permissionCode) },
        after: { ...after, permissions: after.permissions.map((p) => p.permissionCode) },
      });
      return after;
    });
  }
}
