import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Pagination } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { pageArgs, paginated } from '../common/pagination';
import { PrismaService, Tx } from '../prisma/prisma.service';

const SENSITIVE = new Set(['passwordHash', 'mfaSecretEnc', 'refreshTokenHash', 'password', 'currentPassword', 'newPassword']);

/** Remove campos sensíveis e converte para JSON seguro. */
export function redact(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(
    JSON.stringify(value, (k, v) => (SENSITIVE.has(k) ? '[REDACTED]' : typeof v === 'bigint' ? v.toString() : v)),
  ) as Prisma.InputJsonValue;
}

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
}

export interface AuditActor { userId?: string | null; organizationId?: string | null; ip?: string; userAgent?: string; requestId?: string }

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Grava na mesma transação da alteração de negócio (SEC-R07: sem alteração sem trilha). */
  async record(tx: Tx | PrismaService, actor: AuditActor | AccessContext, e: AuditEntry): Promise<void> {
    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId ?? null,
        userId: actor.userId ?? null,
        action: e.action,
        entity: e.entity,
        entityId: e.entityId ?? null,
        before: redact(e.before),
        after: redact(e.after),
        metadata: redact(e.metadata),
        ip: actor.ip,
        userAgent: actor.userAgent,
        requestId: actor.requestId,
      },
    });
  }

  async list(ctx: AccessContext, p: Pagination & { entity?: string; entityId?: string; userId?: string }) {
    const where: Prisma.AuditLogWhereInput = {
      organizationId: ctx.organizationId,
      ...(p.entity ? { entity: p.entity } : {}),
      ...(p.entityId ? { entityId: p.entityId } : {}),
      ...(p.userId ? { userId: p.userId } : {}),
      ...(p.search ? { OR: [{ action: { contains: p.search, mode: 'insensitive' } }, { entity: { contains: p.search, mode: 'insensitive' } }] } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...pageArgs(p) }),
      this.prisma.auditLog.count({ where }),
    ]);
    const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean))] as string[];
    const users = await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    return paginated(rows.map((r) => ({ ...r, user: r.userId ? byId.get(r.userId) ?? null : null })), total, p);
  }
}
