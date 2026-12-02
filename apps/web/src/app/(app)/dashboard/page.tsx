'use client';
import { useQuery } from '@tanstack/react-query';
import { Activity, Building2, Info, LogIn, MapPin, ShieldAlert, Users } from 'lucide-react';
import Link from 'next/link';
import { RequirePermission } from '@/components/guard';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { actionLabel, entityLabel } from '@/lib/labels';
import { NAVIGATION } from '@/lib/navigation';
import { useSession } from '@/lib/session';
import { formatDateTime } from '@/lib/utils';

interface Overview {
  generatedAt: string;
  kpis: { companies: number; branches: number; users: number; activeSessions: number; logins7d: number; failedLogins7d: number };
  recentActivity: { id: string; action: string; entity: string; entityId: string | null; createdAt: string }[];
}

/** Cada indicador expõe definição e fonte (exigência da seção 18). */
const KPI_DEFS = [
  { key: 'companies', label: 'Empresas ativas', icon: Building2, def: 'Empresas com situação ativa no seu escopo de acesso.', source: 'companies (active = true)', href: '/cadastros/empresas' },
  { key: 'branches', label: 'Filiais ativas', icon: MapPin, def: 'Filiais ativas visíveis ao seu perfil.', source: 'branches (active = true)', href: '/cadastros/filiais' },
  { key: 'users', label: 'Usuários ativos', icon: Users, def: 'Usuários ativos da organização.', source: 'users (active = true)', href: '/admin/usuarios' },
  { key: 'activeSessions', label: 'Sessões abertas', icon: Activity, def: 'Sessões não revogadas e não expiradas.', source: 'sessions', href: undefined },
  { key: 'logins7d', label: 'Logins (7 dias)', icon: LogIn, def: 'Autenticações bem-sucedidas nos últimos 7 dias.', source: "audit_logs (AUTH_LOGIN)", href: '/admin/auditoria' },
  { key: 'failedLogins7d', label: 'Falhas de acesso (7 dias)', icon: ShieldAlert, def: 'Falhas de senha, MFA e bloqueios nos últimos 7 dias.', source: 'audit_logs (AUTH_*_FAILED, LOCKED)', href: '/admin/auditoria' },
] as const;

export default function DashboardPage() {
  const me = useSession();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Overview>('/dashboard/overview') });
  const upcoming = NAVIGATION.filter((m) => m.items.length === 0);

  return (
    <RequirePermission permission="dashboard.overview.read">
      <PageHeader title={`Olá, ${me.name.split(' ')[0]}`} description={`${me.organization.name} · indicadores atualizados em ${q.data ? formatDateTime(q.data.generatedAt) : '…'}`} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {KPI_DEFS.map((k) => {
          const Icon = k.icon;
          const value = q.data?.kpis[k.key];
          const body = (
            <Card className="h-full transition-colors hover:border-primary/50">
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="flex items-center gap-1 text-sm text-muted-foreground">
                    {k.label}
                    <span title={`${k.def}\nFonte: ${k.source}`}><Info className="size-3.5" aria-hidden /><span className="sr-only">Definição: {k.def} Fonte: {k.source}</span></span>
                  </p>
                  <p className="mt-1 text-3xl font-semibold tabular-nums">{q.isLoading ? '…' : value ?? '—'}</p>
                </div>
                <Icon className="size-5 text-primary" />
              </CardContent>
            </Card>
          );
          return k.href ? <Link key={k.key} href={k.href}>{body}</Link> : <div key={k.key}>{body}</div>;
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Atividade recente</CardTitle></CardHeader>
          <CardContent>
            {q.data?.recentActivity.length ? (
              <ul className="divide-y divide-border text-sm">
                {q.data.recentActivity.map((a) => (
                  <li key={a.id} className="flex justify-between gap-2 py-2">
                    <span>{actionLabel(a.action)} · {entityLabel(a.entity)}</span>
                    <span className="text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Sem atividades registradas ou sem permissão de auditoria.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Roteiro de implantação</CardTitle>
            <p className="text-xs text-muted-foreground">Módulos previstos. Indicadores de frota, ocupação, receita e EBITDA serão exibidos quando os respectivos módulos possuírem dados reais.</p>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
              {upcoming.map((m) => (
                <li key={m.code} className="flex items-center justify-between rounded px-2 py-1 hover:bg-muted">
                  <span>{m.label}</span><span className="text-xs text-muted-foreground">Fase {m.phase}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </RequirePermission>
  );
}
