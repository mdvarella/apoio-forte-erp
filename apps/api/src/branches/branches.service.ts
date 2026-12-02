import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { BranchCreateInput, BranchUpdateInput, Pagination } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { AuditService } from '../audit/audit.service';
import { assertVersionUpdated } from '../common/optimistic';
import { pageArgs, paginated } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private scopeWhere(ctx: AccessContext): Prisma.BranchWhereInput {
    return { organizationId: ctx.organizationId, ...ctx.branchWhereFor('admin.branches.read') };
  }

  async list(ctx: AccessContext, p: Pagination & { companyId?: string }) {
    const where: Prisma.BranchWhereInput = {
      AND: [
        this.scopeWhere(ctx),
        p.companyId ? { companyId: p.companyId } : {},
        p.includeInactive ? {} : { active: true },
        p.search ? { OR: [{ name: { contains: p.search, mode: 'insensitive' } }, { code: { contains: p.search, mode: 'insensitive' } }] } : {},
      ],
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.branch.findMany({ where, orderBy: [{ company: { tradeName: 'asc' } }, { code: 'asc' }], ...pageArgs(p), include: { company: { select: { id: true, tradeName: true } } } }),
      this.prisma.branch.count({ where }),
    ]);
    return paginated(data, total, p);
  }

  async get(ctx: AccessContext, id: string) {
    const b = await this.prisma.branch.findFirst({ where: { AND: [{ id }, this.scopeWhere(ctx)] }, include: { company: { select: { id: true, tradeName: true } } } });
    if (!b) throw new NotFoundException('Filial não encontrada.');
    return b;
  }

  async create(ctx: AccessContext, input: BranchCreateInput) {
    const company = await this.prisma.company.findFirst({ where: { id: input.companyId, organizationId: ctx.organizationId } });
    if (!company) throw new UnprocessableEntityException('Empresa não encontrada.');
    if (!company.active) throw new ConflictException('Não é possível cadastrar filial em empresa inativa.');
    if (!ctx.can('admin.branches.write', { companyId: company.id })) throw new ForbiddenException('Você não tem permissão para cadastrar filiais nesta empresa.');
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.branch.create({
        data: { ...input, code: input.code.toUpperCase(), address: input.address ?? undefined, organizationId: ctx.organizationId, createdById: ctx.userId, updatedById: ctx.userId },
      });
      await this.audit.record(tx, ctx, { action: 'CREATE', entity: 'branch', entityId: created.id, after: created });
      return created;
    });
  }

  async update(ctx: AccessContext, id: string, input: BranchUpdateInput) {
    const before = await this.get(ctx, id);
    if (!ctx.can('admin.branches.write', { companyId: before.companyId, branchId: id })) throw new ForbiddenException('Você não tem permissão para alterar esta filial.');
    const { version, ...data } = input;
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.branch.updateMany({
        where: { id, organizationId: ctx.organizationId, version },
        data: { ...data, code: data.code?.toUpperCase(), address: data.address ?? undefined, version: { increment: 1 }, updatedById: ctx.userId },
      });
      assertVersionUpdated(count, true);
      const after = await tx.branch.findUniqueOrThrow({ where: { id } });
      const { company: _c, ...beforeData } = before;
      await this.audit.record(tx, ctx, { action: 'UPDATE', entity: 'branch', entityId: id, before: beforeData, after });
      return after;
    });
  }

  async setActive(ctx: AccessContext, id: string, active: boolean, version: number) {
    const before = await this.get(ctx, id);
    if (!ctx.can('admin.branches.write', { companyId: before.companyId })) throw new ForbiddenException('Você não tem permissão para alterar esta filial.');
    if (active) {
      const company = await this.prisma.company.findUniqueOrThrow({ where: { id: before.companyId } });
      if (!company.active) throw new ConflictException('Reative a empresa antes de reativar a filial.');
    }
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.branch.updateMany({
        where: { id, organizationId: ctx.organizationId, version },
        data: { active, deactivatedAt: active ? null : new Date(), version: { increment: 1 }, updatedById: ctx.userId },
      });
      assertVersionUpdated(count, true);
      const after = await tx.branch.findUniqueOrThrow({ where: { id } });
      await this.audit.record(tx, ctx, { action: active ? 'REACTIVATE' : 'DEACTIVATE', entity: 'branch', entityId: id, before: { active: before.active }, after: { active } });
      return after;
    });
  }
}
