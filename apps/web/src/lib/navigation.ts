import type { PermissionCode } from '@af/shared';
import {
  Banknote, BarChart3, Bot, Briefcase, Building2, ClipboardList, FileSignature, Gauge, HardHat, Landmark,
  type LucideIcon, Receipt, Settings, ShieldCheck, ShoppingCart, Truck, Wrench,
} from 'lucide-react';

export interface NavItem { label: string; href: string; permission?: PermissionCode }
export interface NavModule { code: string; label: string; icon: LucideIcon; phase: number; items: NavItem[]; planned?: string[] }

/**
 * Estrutura do menu (especificação, seção 7). Módulos ainda não implementados aparecem
 * desabilitados com a fase prevista — nunca como telas vazias apresentadas como concluídas.
 */
export const NAVIGATION: NavModule[] = [
  { code: '01', label: 'Dashboard', icon: Gauge, phase: 1, items: [{ label: 'Visão geral', href: '/dashboard', permission: 'dashboard.overview.read' }], planned: ['Visão executiva (Fase 5)', 'Visão financeira (Fase 4)'] },
  {
    code: '02', label: 'Cadastros', icon: Building2, phase: 1,
    items: [
      { label: 'Empresas', href: '/cadastros/empresas', permission: 'admin.companies.read' },
      { label: 'Filiais', href: '/cadastros/filiais', permission: 'admin.branches.read' },
    ],
    planned: ['Clientes', 'Fornecedores', 'Colaboradores', 'Categorias e modelos', 'Centros de custo', 'Obras', 'Tabelas de preços'],
  },
  { code: '03', label: 'Comercial e CRM', icon: Briefcase, phase: 2, items: [] },
  { code: '04', label: 'Contratos de locação', icon: FileSignature, phase: 2, items: [] },
  { code: '05', label: 'Frota e equipamentos', icon: Truck, phase: 2, items: [] },
  { code: '06', label: 'Operações e logística', icon: ClipboardList, phase: 2, items: [] },
  { code: '07', label: 'Manutenção', icon: Wrench, phase: 3, items: [] },
  { code: '08', label: 'Compras e suprimentos', icon: ShoppingCart, phase: 3, items: [] },
  { code: '09', label: 'Medição e faturamento', icon: Receipt, phase: 4, items: [] },
  { code: '10', label: 'Financeiro', icon: Banknote, phase: 4, items: [] },
  { code: '11', label: 'Controladoria', icon: BarChart3, phase: 4, items: [] },
  { code: '12', label: 'Investimentos e patrimônio', icon: Landmark, phase: 5, items: [] },
  { code: '13', label: 'Pessoas e operadores', icon: HardHat, phase: 3, items: [] },
  { code: '14', label: 'Segurança e compliance', icon: ShieldCheck, phase: 3, items: [] },
  { code: '15', label: 'IA e BI', icon: Bot, phase: 7, items: [] },
  {
    code: '16', label: 'Administração', icon: Settings, phase: 1,
    items: [
      { label: 'Usuários', href: '/admin/usuarios', permission: 'admin.users.read' },
      { label: 'Perfis e permissões', href: '/admin/perfis', permission: 'admin.roles.read' },
      { label: 'Auditoria', href: '/admin/auditoria', permission: 'audit.logs.read' },
    ],
    planned: ['Parâmetros', 'Fluxos de aprovação', 'Integrações', 'Notificações'],
  },
];

export const ACCOUNT_ITEMS: NavItem[] = [{ label: 'Minha conta e segurança', href: '/conta/seguranca' }];

export function findNav(pathname: string): { module?: NavModule; item?: NavItem } {
  for (const m of NAVIGATION) for (const i of m.items) if (pathname === i.href || pathname.startsWith(`${i.href}/`)) return { module: m, item: i };
  const acc = ACCOUNT_ITEMS.find((i) => pathname.startsWith(i.href));
  return { item: acc };
}

export const allNavItems = (): (NavItem & { module: string })[] => [
  ...NAVIGATION.flatMap((m) => m.items.map((i) => ({ ...i, module: m.label }))),
  ...ACCOUNT_ITEMS.map((i) => ({ ...i, module: 'Conta' })),
];

