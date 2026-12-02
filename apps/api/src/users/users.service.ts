import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Pagination, UserCreateInput, UserUpdateInput } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { AuthService } from '../auth/auth.service';
import { AuditService } from '../audit/audit.service';
import { assertVersionUpdated } from '../common/optimistic';
import { pageArgs, paginated } from '../common/pagination';
import { PrismaService, Tx } from '../prisma/prisma.service';

type RoleAssignment = UserCreateInput['roles'][number];

const userSelect = {
  id: true, name: true, email: true, active: true, mfaEnabled: true, lastLoginAt: true, lockedUntil: true,
  version: true, createdAt: true, updatedAt: true,
  roles: { select: { id: true, roleId: true, companyId: true, branchId: true, role: { select: { code: true, name: true } }, company: { select: { tradeName: true } }, branch: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

/**
 * Administração de usuários (BR-IAM-01..05). Exige permissão com abrangência de organização.
 */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly auth: AuthService) {}

  private requireOrgWide(ctx: AccessContext, p: 'admin.users.read' | 'admin.users.write'): void {
    if (!ctx.isOrgWide(p)) throw new ForbiddenException('A administração de usuários exige perfil com abrangência de organização.');
  }

  async list(ctx: AccessContext, p: Pagination) {
    this.requireOrgWide(ctx, 'admin.users.read');
    const where: Prisma.UserWhereInput = {
      organizationId: ctx.organizationId,
      ...(p.includeInactive ? {} : { active: true }),
      ...(p.search ? { OR: [{ name: { contains: p.search, mode: 'insensitive' } }, { email: { contains: p.search, mode: 'insensitive' } }] } : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, select: userSelect, orderBy: { name: 'asc' }, ...pageArgs(p) }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(data, total, p);
  }

  async get(ctx: AccessContext, id: string) {
    this.requireOrgWide(ctx, 'admin.users.read');
    const u = await this.prisma.user.findFirst({ where: { id, organizationId: ctx.organizationId }, select: userSelect });
    if (!u) throw new NotFoundException('Usuário não encontrado.');
    return u;
  }

  /**
   * BR-IAM-02 (anti-escalonamento): só é possível atribuir perfis cujas permissões o próprio
   * administrador possui com abrangência de organização. Valida também o escopo empresa/filial.
   */
  private async validateAssignments(ctx: AccessContext, roles: RoleAssignment[]): Promise<void> {
    const roleIds = [...new Set(roles.map((r) => r.roleId))];
    const found = await this.prisma.role.findMany({ where: { id: { in: roleIds }, organizationId: ctx.organizationId }, include: { permissions: true } });
    if (found.length !== roleIds.length) throw new UnprocessableEntityException('Perfil inválido.');
    for (const role of found) {
      const missing = role.permissions.map((p) => p.permissionCode).filter((p) => !ctx.orgWide.has(p));
      if (missing.length) throw new ForbiddenException(`Você não pode atribuir o perfil "${role.name}" porque não possui todas as permissões dele.`);
    }
    for (const r of roles) {
      if (r.branchId && !r.companyId) throw new UnprocessableEntityException('Informe a empresa ao restringir por filial.');
      if (r.companyId) {
        const c = await this.prisma.company.findFirst({ where: { id: r.companyId, organizationId: ctx.organizationId } });
        if (!c) throw new UnprocessableEntityException('Empresa inválida na atribuição de perfil.');
      }
      if (r.branchId) {
        const b = await this.prisma.branch.findFirst({ where: { id: r.branchId, companyId: r.companyId ?? undefined, organizationId: ctx.organizationId } });
        if (!b) throw new UnprocessableEntityException('Filial inválida ou não pertence à empresa informada.');
      }
    }
  }

  private async writeRoles(tx: Tx, userId: string, roles: RoleAssignment[]): Promise<void> {
    await tx.userRole.deleteMany({ where: { userId } });
    await tx.userRole.createMany({ data: roles.map((r) => ({ userId, roleId: r.roleId, companyId: r.companyId ?? null, branchId: r.branchId ?? null })) });
  }

  async create(ctx: AccessContext, input: UserCreateInput) {
    this.requireOrgWide(ctx, 'admin.users.write');
    await this.validateAssignments(ctx, input.roles);
    const passwordHash = await this.auth.hashPassword(input.password);
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { organizationId: ctx.organizationId, name: input.name, email: input.email, passwordHash } });
      await this.writeRoles(tx, u.id, input.roles);
      const after = await tx.user.findUniqueOrThrow({ where: { id: u.id }, select: userSelect });
      await this.audit.record(tx, ctx, { action: 'CREATE', entity: 'user', entityId: u.id, after });
      return after;
    });
  }

  async update(ctx: AccessContext, id: string, input: UserUpdateInput) {
    this.requireOrgWide(ctx, 'admin.users.write');
    const before = await this.get(ctx, id);
    if (input.roles && id === ctx.userId) throw new ForbiddenException('Você não pode alterar os próprios perfis (segregação de funções).');
    if (input.roles) await this.validateAssignments(ctx, input.roles);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id, organizationId: ctx.organizationId, version: input.version },
        data: { ...(input.name ? { name: input.name } : {}), version: { increment: 1 } },
      });
      assertVersionUpdated(count, true);
      if (input.roles) await this.writeRoles(tx, id, input.roles);
      const after = await tx.user.findUniqueOrThrow({ where: { id }, select: userSelect });
      await this.audit.record(tx, ctx, { action: 'UPDATE', entity: 'user', entityId: id, before, after });
      return after;
    });
  }

  async setActive(ctx: AccessContext, id: string, active: boolean, version: number) {
    this.requireOrgWide(ctx, 'admin.users.write');
    if (id === ctx.userId && !active) throw new BadRequestException('Você não pode inativar o próprio usuário.');
    await this.get(ctx, id);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id, organizationId: ctx.organizationId, version },
        data: { active, deactivatedAt: active ? null : new Date(), version: { increment: 1 } },
      });
      assertVersionUpdated(count, true);
      if (!active) await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'user_deactivated' } });
      await this.audit.record(tx, ctx, { action: active ? 'REACTIVATE' : 'DEACTIVATE', entity: 'user', entityId: id, after: { active } });
      return tx.user.findUniqueOrThrow({ where: { id }, select: userSelect });
    });
  }

  async unlock(ctx: AccessContext, id: string) {
    this.requireOrgWide(ctx, 'admin.users.write');
    await this.get(ctx, id);
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { lockedUntil: null, failedLoginCount: 0, version: { increment: 1 } } });
      await this.audit.record(tx, ctx, { action: 'UNLOCK', entity: 'user', entityId: id });
      return tx.user.findUniqueOrThrow({ where: { id }, select: userSelect });
    });
  }

  async resetPassword(ctx: AccessContext, id: string, password: string) {
    this.requireOrgWide(ctx, 'admin.users.write');
    if (id === ctx.userId) throw new BadRequestException('Use "Alterar minha senha" para o próprio usuário.');
    await this.get(ctx, id);
    const passwordHash = await this.auth.hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash, passwordChangedAt: new Date(), lockedUntil: null, failedLoginCount: 0, version: { increment: 1 } } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'password_reset' } });
      await this.audit.record(tx, ctx, { action: 'PASSWORD_RESET', entity: 'user', entityId: id });
    });
  }
}
