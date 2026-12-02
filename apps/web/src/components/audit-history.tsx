'use client';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '@/lib/api';
import { actionLabel } from '@/lib/labels';
import { useCan } from '@/lib/session';
import type { AuditLog, Paginated } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { ChangeDiff } from './change-diff';

/** Histórico de alterações de um registro (rastreabilidade completa). */
export function AuditHistory({ entity, entityId }: { entity: string; entityId: string }) {
  const can = useCan();
  const q = useQuery({
    queryKey: ['audit', entity, entityId],
    queryFn: () => api<Paginated<AuditLog>>(`/audit-logs${qs({ entity, entityId, pageSize: 50 })}`),
    enabled: can('audit.logs.read'),
  });
  if (!can('audit.logs.read')) return <p className="text-sm text-muted-foreground">Sem permissão para consultar o histórico.</p>;
  if (!q.data?.data.length) return <p className="text-sm text-muted-foreground">{q.isLoading ? 'Carregando…' : 'Sem registros.'}</p>;
  return (
    <ol className="space-y-3">
      {q.data.data.map((l) => (
        <li key={l.id} className="border-l-2 border-primary/40 pl-3">
          <div className="text-sm"><span className="font-medium">{actionLabel(l.action)}</span> por {l.user?.name ?? 'sistema'} · <span className="text-muted-foreground">{formatDateTime(l.createdAt)}</span></div>
          <ChangeDiff before={l.before} after={l.after} />
        </li>
      ))}
    </ol>
  );
}
