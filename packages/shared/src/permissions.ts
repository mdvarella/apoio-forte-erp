/**
 * Catálogo central de permissões (RBAC).
 * Formato: <módulo>.<recurso>.<ação>. Fonte única para API e Web.
 * Requisito: SEC-003 (permissões por módulo e por ação).
 */
export const PERMISSIONS = {
  // Administração
  'admin.companies.read': 'Consultar empresas',
  'admin.companies.write': 'Criar e alterar empresas',
  'admin.branches.read': 'Consultar filiais',
  'admin.branches.write': 'Criar e alterar filiais',
  'admin.users.read': 'Consultar usuários',
  'admin.users.write': 'Criar, alterar e inativar usuários',
  'admin.roles.read': 'Consultar perfis e permissões',
  'admin.roles.write': 'Criar e alterar perfis',
  'audit.logs.read': 'Consultar trilha de auditoria',
  'dashboard.overview.read': 'Visualizar painel inicial',
} as const;

export type PermissionCode = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionCode[];

/** Perfis iniciais exigidos pela especificação (seção 25). */
export const DEFAULT_ROLES: Record<string, { name: string; description: string; permissions: PermissionCode[] }> = {
  ADMIN: { name: 'Administrador', description: 'Acesso total à organização', permissions: ALL_PERMISSIONS },
  DIRETOR: {
    name: 'Diretor',
    description: 'Visão executiva e consultas',
    permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read', 'admin.users.read', 'audit.logs.read'],
  },
  GERENTE: { name: 'Gerente', description: 'Gestão de filial', permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read', 'admin.users.read'] },
  COMERCIAL: { name: 'Comercial', description: 'CRM, propostas e contratos', permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read'] },
  OPERACIONAL: { name: 'Operacional', description: 'Logística, vistorias e movimentações', permissions: ['dashboard.overview.read', 'admin.branches.read'] },
  FINANCEIRO: { name: 'Financeiro', description: 'Contas a pagar e receber', permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read'] },
  CONTROLADORIA: { name: 'Controladoria', description: 'DRE, orçamento e rentabilidade', permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read', 'audit.logs.read'] },
  COMPRAS: { name: 'Compras', description: 'Solicitações e pedidos de compra', permissions: ['dashboard.overview.read', 'admin.branches.read'] },
  ALMOXARIFADO: { name: 'Almoxarifado', description: 'Estoque e requisições', permissions: ['dashboard.overview.read', 'admin.branches.read'] },
  MANUTENCAO: { name: 'Manutenção', description: 'Ordens de serviço e planos preventivos', permissions: ['dashboard.overview.read', 'admin.branches.read'] },
  FISCAL: { name: 'Fiscal', description: 'Documentos e regras fiscais', permissions: ['dashboard.overview.read', 'admin.companies.read'] },
  AUDITOR: {
    name: 'Auditor',
    description: 'Somente leitura com acesso à auditoria',
    permissions: ['dashboard.overview.read', 'admin.companies.read', 'admin.branches.read', 'admin.users.read', 'admin.roles.read', 'audit.logs.read'],
  },
  CLIENTE: { name: 'Cliente', description: 'Acesso ao portal do cliente (Fase 6)', permissions: [] },
};

export function hasPermission(granted: readonly string[], required: PermissionCode | PermissionCode[]): boolean {
  const req = Array.isArray(required) ? required : [required];
  return req.every((p) => granted.includes(p));
}
