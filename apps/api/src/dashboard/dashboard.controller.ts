import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { PrismaService } from '../prisma/prisma.service';

/** Painel da Fase 1: somente indicadores com dados reais já existentes (sem números ilustrativos). */
@ApiTags('Painel')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview') @RequirePermissions('dashboard.overview.read')
  async overview(@Ctx() ctx: AccessContext) {
    const org = ctx.organizationId;
    const since = new Date(Date.now() - 7 * 86_400_000);
    const companyIds = ctx.companyIdsFor('admin.companies.read');
    const [companies, branches, users, activeSessions, logins7d, failed7d, recent] = await this.prisma.$transaction([
      this.prisma.company.count({ where: { organizationId: org, active: true, ...(companyIds ? { id: { in: companyIds } } : {}) } }),
      this.prisma.branch.count({ where: { organizationId: org, active: true, ...ctx.branchWhereFor('admin.branches.read') } }),
      this.prisma.user.count({ where: { organizationId: org, active: true } }),
      this.prisma.session.count({ where: { user: { organizationId: org }, revokedAt: null, expiresAt: { gt: new Date() } } }),
      this.prisma.auditLog.count({ where: { organizationId: org, action: 'AUTH_LOGIN', createdAt: { gte: since } } }),
      this.prisma.auditLog.count({ where: { organizationId: org, action: { in: ['AUTH_LOGIN_FAILED', 'AUTH_ACCOUNT_LOCKED', 'AUTH_MFA_FAILED'] }, createdAt: { gte: since } } }),
      this.prisma.auditLog.findMany({
        where: { organizationId: org, NOT: { action: { startsWith: 'AUTH_' } } },
        orderBy: { createdAt: 'desc' }, take: 8,
        select: { id: true, action: true, entity: true, entityId: true, createdAt: true, userId: true },
      }),
    ]);
    return {
      generatedAt: new Date().toISOString(),
      kpis: { companies, branches, users, activeSessions, logins7d, failedLogins7d: failed7d },
      recentActivity: ctx.hasAny('audit.logs.read') ? recent : [],
    };
  }
}

@Module({ controllers: [DashboardController] })
export class DashboardModule {}
