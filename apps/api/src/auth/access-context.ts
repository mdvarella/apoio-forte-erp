import type { PermissionCode } from '@af/shared';

export interface ScopedGrant { companyId: string; branchId: string | null; permissions: Set<string> }

/**
 * Contexto de acesso do usuário autenticado.
 * - Perfis sem empresa/filial valem para toda a organização (orgWide).
 * - Perfis com empresa valem para a empresa e todas as suas filiais.
 * - Perfis com filial valem somente para aquela filial.
 */
export class AccessContext {
  constructor(
    readonly userId: string,
    readonly organizationId: string,
    readonly sessionId: string,
    readonly email: string,
    readonly name: string,
    readonly orgWide: Set<string>,
    readonly scoped: ScopedGrant[],
    readonly ip?: string,
    readonly userAgent?: string,
    readonly requestId?: string,
  ) {}

  /** Possui a permissão em algum escopo (usado para liberar o endpoint). */
  hasAny(p: PermissionCode): boolean {
    return this.orgWide.has(p) || this.scoped.some((s) => s.permissions.has(p));
  }

  isOrgWide(p: PermissionCode): boolean { return this.orgWide.has(p); }

  /** Possui a permissão para a empresa/filial informada. */
  can(p: PermissionCode, target: { companyId: string; branchId?: string | null }): boolean {
    if (this.orgWide.has(p)) return true;
    return this.scoped.some(
      (s) => s.permissions.has(p) && s.companyId === target.companyId && (s.branchId === null || s.branchId === target.branchId),
    );
  }

  /** Empresas visíveis para a permissão; `null` = sem restrição na organização. */
  companyIdsFor(p: PermissionCode): string[] | null {
    if (this.orgWide.has(p)) return null;
    return [...new Set(this.scoped.filter((s) => s.permissions.has(p)).map((s) => s.companyId))];
  }

  /** Filtro Prisma de filiais visíveis para a permissão. */
  branchWhereFor(p: PermissionCode): Record<string, unknown> {
    if (this.orgWide.has(p)) return {};
    const grants = this.scoped.filter((s) => s.permissions.has(p));
    const companyIds = grants.filter((g) => g.branchId === null).map((g) => g.companyId);
    const branchIds = grants.filter((g) => g.branchId !== null).map((g) => g.branchId as string);
    return { OR: [{ companyId: { in: companyIds } }, { id: { in: branchIds } }] };
  }

  allPermissions(): string[] {
    const all = new Set(this.orgWide);
    for (const s of this.scoped) s.permissions.forEach((p) => all.add(p));
    return [...all].sort();
  }
}
