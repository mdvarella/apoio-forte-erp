import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessContext, ScopedGrant } from './access-context';

@Injectable()
export class AccessLoader {
  constructor(private readonly prisma: PrismaService) {}

  /** Carrega perfis e permissões a cada requisição: revogações têm efeito imediato. */
  async load(userId: string, sessionId: string, meta: { ip?: string; userAgent?: string; requestId?: string }): Promise<AccessContext | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: true } } } } },
    });
    if (!user || !user.active) return null;
    const orgWide = new Set<string>();
    const scoped: ScopedGrant[] = [];
    for (const ur of user.roles) {
      const perms = ur.role.permissions.map((p) => p.permissionCode);
      if (!ur.companyId) perms.forEach((p) => orgWide.add(p));
      else scoped.push({ companyId: ur.companyId, branchId: ur.branchId, permissions: new Set(perms) });
    }
    return new AccessContext(user.id, user.organizationId, sessionId, user.email, user.name, orgWide, scoped, meta.ip, meta.userAgent, meta.requestId);
  }
}
