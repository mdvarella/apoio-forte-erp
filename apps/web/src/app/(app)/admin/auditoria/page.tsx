'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye } from 'lucide-react';
import * as React from 'react';
import { ChangeDiff } from '@/components/change-diff';
import { DataTable, useServerTable } from '@/components/data-table';
import { RequirePermission } from '@/components/guard';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';
import { api, qs } from '@/lib/api';
import { actionLabel, ENTITY_LABELS, entityLabel } from '@/lib/labels';
import type { AuditLog, Paginated } from '@/lib/types';
import { downloadCsv, formatDateTime } from '@/lib/utils';

const variantFor = (a: string) => (/FAILED|LOCKED|REUSE/.test(a) ? 'alert' : /DEACTIVATE/.test(a) ? 'warn' : a.startsWith('AUTH_') ? 'default' : 'info');

export default function AuditPage() {
  const t = useServerTable('audit', { pageSize: 50 });
  const [entity, setEntity] = React.useState('');
  const [detail, setDetail] = React.useState<AuditLog | null>(null);
  const params = { ...t.query, includeInactive: undefined, entity: entity || undefined };
  const q = useQuery({ queryKey: ['audit-logs', params], queryFn: () => api<Paginated<AuditLog>>(`/audit-logs${qs(params)}`), placeholderData: keepPreviousData });

  const columns = React.useMemo<ColumnDef<AuditLog, unknown>[]>(() => [
    { accessorKey: 'createdAt', header: 'Data/hora', cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(getValue() as string)}</span> },
    { accessorKey: 'action', header: 'Ação', cell: ({ getValue }) => <Badge variant={variantFor(getValue() as string)}>{actionLabel(getValue() as string)}</Badge> },
    { accessorKey: 'entity', header: 'Entidade', cell: ({ getValue }) => entityLabel(getValue() as string) },
    { id: 'user', accessorFn: (l) => l.user?.name ?? '—', header: 'Usuário' },
    { accessorKey: 'ip', header: 'IP', cell: ({ getValue }) => <span className="font-mono text-xs">{(getValue() as string) ?? '—'}</span> },
    { accessorKey: 'entityId', header: 'ID do registro', cell: ({ getValue }) => <span className="font-mono text-[10px] text-muted-foreground">{(getValue() as string) ?? '—'}</span> },
    { id: 'view', header: '', enableHiding: false, enableSorting: false, cell: ({ row }) => <Button size="icon" variant="ghost" aria-label="Ver detalhes" onClick={() => setDetail(row.original)}><Eye /></Button> },
  ], []);

  async function exportCsv() {
    const all = await api<Paginated<AuditLog>>(`/audit-logs${qs({ ...params, page: 1, pageSize: 200 })}`);
    downloadCsv('auditoria.csv', ['Data/hora', 'Ação', 'Entidade', 'Registro', 'Usuário', 'IP'], all.data.map((l) => [formatDateTime(l.createdAt), actionLabel(l.action), entityLabel(l.entity), l.entityId, l.user?.email, l.ip]));
  }

  return (
    <RequirePermission permission="audit.logs.read">
      <PageHeader title="Auditoria" description="Trilha imutável de alterações e eventos de acesso." />
      <DataTable
        columns={columns} data={q.data} loading={q.isLoading} error={q.error?.message} table={t} onExport={exportCsv} showInactiveToggle={false}
        toolbar={
          <Select aria-label="Filtrar por entidade" className="w-40" value={entity} onChange={(e) => { setEntity(e.target.value); t.setState((s) => ({ ...s, page: 1 })); }}>
            <option value="">Todas as entidades</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        }
      />
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        {detail && (
          <DialogContent title={`${actionLabel(detail.action)} · ${entityLabel(detail.entity)}`} description={formatDateTime(detail.createdAt)} className="max-w-2xl">
            <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Usuário</dt><dd>{detail.user ? `${detail.user.name} (${detail.user.email})` : '—'}</dd>
              <dt className="text-muted-foreground">Registro</dt><dd className="font-mono text-xs">{detail.entityId ?? '—'}</dd>
              <dt className="text-muted-foreground">IP</dt><dd className="font-mono text-xs">{detail.ip ?? '—'}</dd>
            </dl>
            <ChangeDiff before={detail.before} after={detail.after} />
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-muted-foreground">Dados completos (JSON)</summary>
              <pre className="mt-2 max-h-80 overflow-auto rounded bg-muted p-2">{JSON.stringify({ before: detail.before, after: detail.after, metadata: detail.metadata }, null, 2)}</pre>
            </details>
          </DialogContent>
        )}
      </Dialog>
    </RequirePermission>
  );
}
