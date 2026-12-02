'use client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Power } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { formatCNPJ } from '@af/shared';
import { DataTable, useServerTable } from '@/components/data-table';
import { RequirePermission } from '@/components/guard';
import { PageHeader, StatusBadge } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { api, qs } from '@/lib/api';
import { useCan } from '@/lib/session';
import type { Company, Paginated } from '@/lib/types';
import { useToggleActive } from '@/lib/use-toggle-active';
import { downloadCsv } from '@/lib/utils';
import { CompanyForm } from './company-form';

export default function CompaniesPage() {
  const can = useCan();
  const t = useServerTable('companies');
  const [editing, setEditing] = React.useState<Company | 'new' | null>(null);
  const toggle = useToggleActive('companies', 'Empresa', ['companies']);
  const q = useQuery({ queryKey: ['companies', t.query], queryFn: () => api<Paginated<Company>>(`/companies${qs(t.query)}`), placeholderData: keepPreviousData });

  const columns = React.useMemo<ColumnDef<Company, unknown>[]>(() => [
    { accessorKey: 'tradeName', header: 'Nome fantasia', cell: ({ row }) => <Link className="font-medium text-primary hover:underline" href={`/cadastros/empresas/${row.original.id}`}>{row.original.tradeName}</Link>, enableHiding: false },
    { accessorKey: 'legalName', header: 'Razão social' },
    { accessorKey: 'cnpj', header: 'CNPJ', cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{formatCNPJ(getValue() as string)}</span> },
    { id: 'city', accessorFn: (c) => (c.address?.city ? `${c.address.city}${c.address.state ? `/${c.address.state}` : ''}` : '—'), header: 'Cidade/UF' },
    { id: 'branches', accessorFn: (c) => c._count?.branches ?? 0, header: 'Filiais ativas' },
    { accessorKey: 'active', header: 'Situação', cell: ({ getValue }) => <StatusBadge active={getValue() as boolean} /> },
    {
      id: 'actions', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => can('admin.companies.write') && (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label={`Editar ${row.original.tradeName}`} onClick={() => setEditing(row.original)}><Pencil /></Button>
          <Button
            size="icon" variant="ghost"
            aria-label={`${row.original.active ? 'Inativar' : 'Reativar'} ${row.original.tradeName}`}
            onClick={() => confirm(`${row.original.active ? 'Inativar' : 'Reativar'} a empresa ${row.original.tradeName}?`) && toggle.mutate(row.original)}
          ><Power className={row.original.active ? 'text-alert' : 'text-ok'} /></Button>
        </div>
      ),
    },
  ], [can, toggle]);

  async function exportCsv() {
    const all = await api<Paginated<Company>>(`/companies${qs({ ...t.query, page: 1, pageSize: 200 })}`);
    downloadCsv('empresas.csv', ['Nome fantasia', 'Razão social', 'CNPJ', 'Cidade', 'UF', 'Situação'], all.data.map((c) => [c.tradeName, c.legalName, formatCNPJ(c.cnpj), c.address?.city, c.address?.state, c.active ? 'Ativo' : 'Inativo']));
  }

  return (
    <RequirePermission permission="admin.companies.read">
      <PageHeader
        title="Empresas"
        description="Empresas (CNPJs) do grupo econômico."
        actions={can('admin.companies.write') && <Button onClick={() => setEditing('new')}><Plus /> Nova empresa</Button>}
      />
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error?.message} table={t} onExport={exportCsv} />
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <DialogContent title={editing === 'new' ? 'Nova empresa' : `Editar ${editing.tradeName}`} className="max-w-2xl">
            <CompanyForm company={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          </DialogContent>
        )}
      </Dialog>
    </RequirePermission>
  );
}
