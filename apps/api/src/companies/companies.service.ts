import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CompanyCreateInput, CompanyUpdateInput, Pagination } from '@af/shared';
import { onlyDigits } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { AuditService } from '../audit/audit.service';
import { assertVersionUpdated } from '../common/optimistic';
import { pageArgs, paginated } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private scopeWhere(ctx: AccessContext): Prisma.CompanyWhereInput {
    const ids = ctx.companyIdsFor('admin.companies.read');
    return { organizationId: ctx.organizationId, ...(ids ? { id: { in: ids } } : {}) };
  }

  async list(ctx: AccessContext, p: Pagination) {
    const digits = p.search ? onlyDigits(p.search) : '';
    const where: Prisma.CompanyWhereInput = {
      ...this.scopeWhere(ctx),
      ...(p.includeInactive ? {} : { active: true }),
      ...(p.search
        ? { OR: [
            { tradeName: { contains: p.search, mode: 'insensitive' } },
            { legalName: { contains: p.search, mode: 'insensitive' } },
            ...(digits ? [{ cnpj: { startsWith: digits } }] : []),
          ] }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({ where, orderBy: { tradeName: 'asc' }, ...pageArgs(p), include: { _count: { select: { branches: { where: { active: true } } } } } }),
      this.prisma.company.count({ where }),
    ]);
    return paginated(data, total, p);
  }

  /** Recurso de outra organização ou fora do escopo retorna 404 (não revela existência). */
  async get(ctx: AccessContext, id: string) {
    const c = await this.prisma.company.findFirst({ where: { AND: [{ id }, this.scopeWhere(ctx)] }, include: {
        // Somente filiais dentro do escopo de leitura de filiais do usuário.
        branches: {
          where: ctx.hasAny('admin.branches.read') ? ctx.branchWhereFor('admin.branches.read') : { id: { in: [] } },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!c) throw new NotFoundException('Empresa não encontrada.');
    return c;
  }

  async create(ctx: AccessContext, input: CompanyCreateInput) {
    if (!ctx.isOrgWide('admin.companies.write')) throw new ForbiddenException('Somente perfis com abrangência de organização podem cadastrar empresas.');
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.company.create({
        data: { ...input, address: input.address ?? undefined, organizationId: ctx.organizationId, createdById: ctx.userId, updatedById: ctx.userId },
      });
      await this.audit.record(tx, ctx, { action: 'CREATE', entity: 'company', entityId: created.id, after: created });
      return created;
    });
  }

  async update(ctx: AccessContext, id: string, input: CompanyUpdateInput) {
    const before = await this.get(ctx, id);
    if (!ctx.can('admin.companies.write', { companyId: id })) throw new ForbiddenException('Você não tem permissão para alterar esta empresa.');
    const { version, ...data } = input;
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.company.updateMany({
        where: { id, organizationId: ctx.organizationId, version },
        data: { ...data, address: data.address ?? undefined, version: { increment: 1 }, updatedById: ctx.userId },
      });
      assertVersionUpdated(count, true);
      const after = await tx.company.findUniqueOrThrow({ where: { id } });
      const { branches: _b, ...beforeData } = before;
      await this.audit.record(tx, ctx, { action: 'UPDATE', entity: 'company', entityId: id, before: beforeData, after });
      return after;
    });
  }

  async setActive(ctx: AccessContext, id: string, active: boolean, version: number) {
    const before = await this.get(ctx, id);
    if (!ctx.isOrgWide('admin.companies.write')) throw new ForbiddenException('Somente perfis com abrangência de organização podem inativar empresas.');
    const activeBranches = active ? 0 : await this.prisma.branch.count({ where: { companyId: id, active: true } });
    if (activeBranches > 0) {
      throw new ConflictException('Inative todas as filiais antes de inativar a empresa.');
    }
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.company.updateMany({
        where: { id, organizationId: ctx.organizationId, version },
        data: { active, deactivatedAt: active ? null : new Date(), version: { increment: 1 }, updatedById: ctx.userId },
      });
      assertVersionUpdated(count, true);
      const after = await tx.company.findUniqueOrThrow({ where: { id } });
      await this.audit.record(tx, ctx, { action: active ? 'REACTIVATE' : 'DEACTIVATE', entity: 'company', entityId: id, before: { active: before.active }, after: { active } });
      return after;
    });
  }
}
