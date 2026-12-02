import type { Paginated } from '@af/shared';
export type { Paginated };

export interface Address { street?: string; number?: string; district?: string; city?: string; state?: string; zipCode?: string }

export interface Company {
  id: string; legalName: string; tradeName: string; cnpj: string; stateRegistration?: string | null; municipalRegistration?: string | null;
  email?: string | null; phone?: string | null; timezone: string; address?: Address | null; active: boolean; version: number;
  createdAt: string; updatedAt: string; _count?: { branches: number }; branches?: Branch[];
}
export interface Branch {
  id: string; companyId: string; code: string; name: string; cnpj?: string | null; email?: string | null; phone?: string | null;
  address?: Address | null; active: boolean; version: number; createdAt: string; updatedAt: string; company?: { id: string; tradeName: string };
}
export interface Role { id: string; code: string; name: string; description?: string | null; isSystem: boolean; version: number; permissions: string[]; assignments: number }
export interface UserRow {
  id: string; name: string; email: string; active: boolean; mfaEnabled: boolean; lastLoginAt?: string | null; lockedUntil?: string | null; version: number;
  roles: { id: string; roleId: string; companyId: string | null; branchId: string | null; role: { code: string; name: string }; company?: { tradeName: string } | null; branch?: { name: string } | null }[];
}
export interface Me {
  id: string; name: string; email: string; mfaEnabled: boolean; lastLoginAt?: string | null; permissions: string[];
  organization: { id: string; name: string; isDemo: boolean };
  roles: { role: { code: string; name: string }; company?: { id: string; tradeName: string } | null; branch?: { id: string; name: string } | null }[];
}
export interface AuditLog {
  id: string; action: string; entity: string; entityId?: string | null; before?: unknown; after?: unknown; metadata?: unknown;
  ip?: string | null; createdAt: string; user?: { id: string; name: string; email: string } | null;
}
