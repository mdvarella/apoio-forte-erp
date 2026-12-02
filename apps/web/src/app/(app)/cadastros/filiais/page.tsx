'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Loader2, Pencil, Plus, Power } from 'lucide-react';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { branchCreateSchema, formatCNPJ, UF_LIST } from '@af/shared';
import { DataTable, useServerTable } from '@/components/data-table';
import { RequirePermission } from '@/components/guard';
import { PageHeader, StatusBadge } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { api, qs } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { useCan } from '@/lib/session';
import type { Branch, Company, Paginated } from '@/lib/types';
import { useToggleActive } from '@/lib/use-toggle-active';
import { downloadCsv } from '@/lib/utils';

type FormIn = z.input<typeof branchCreateSchema>;
type FormOut = z.output<typeof branchCreateSchema>;

function BranchForm({ branch, onDone }: { branch?: Branch; onDone: () => void }) {
  const qc = useQueryClient();
  const companies = useQuery({ queryKey: ['companies', 'options'], queryFn: () => api<Paginated<Company>>('/companies?pageSize=200') });
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(branchCreateSchema),
    defaultValues: branch
      ? { companyId: branch.companyId, code: branch.code, name: branch.name, cnpj: branch.cnpj ? formatCNPJ(branch.cnpj) : '', email: branch.email ?? '', phone: branch.phone ?? '',
          address: { city: branch.address?.city ?? '', state: (branch.address?.state || undefined) as (typeof UF_LIST)[number] | undefined } }
      : { companyId: '', code: '', name: '' },
  });
  const { register, formState: { errors, isSubmitting } } = form;
  const save = useMutation({
    mutationFn: ({ companyId, ...v }: FormOut) =>
      branch ? api(`/branches/${branch.id}`, { method: 'PATCH', body: { ...v, version: branch.version } }) : api('/branches', { method: 'POST', body: { companyId, ...v } }),
    onSuccess: () => { toast.success(branch ? 'Filial atualizada.' : 'Filial cadastrada.'); void qc.invalidateQueries({ queryKey: ['branches'] }); onDone(); },
    onError: (e) => applyServerErrors(e, form.setError),
    meta: { silent: true },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.mutateAsync(v).catch(() => undefined))} noValidate className="grid gap-3 sm:grid-cols-2">
      <Field label="Empresa *" htmlFor="companyId" error={errors.companyId?.message} className="sm:col-span-2">
        <Select id="companyId" disabled={!!branch} aria-invalid={!!errors.companyId} {...register('companyId')}>
          <option value="">Selecione…</option>
          {companies.data?.data.map((c) => <option key={c.id} value={c.id}>{c.tradeName}</option>)}
        </Select>
      </Field>
      <Field label="Código *" htmlFor="code" error={errors.code?.message} hint="Ex.: SP01"><Input id="code" className="uppercase" aria-invalid={!!errors.code} {...register('code')} /></Field>
      <Field label="Nome *" htmlFor="name" error={errors.name?.message}><Input id="name" aria-invalid={!!errors.name} {...register('name')} /></Field>
      <Field label="CNPJ da filial" htmlFor="cnpj" error={errors.cnpj?.message}><Input id="cnpj" inputMode="numeric" {...register('cnpj')} /></Field>
      <Field label="E-mail" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" {...register('email')} /></Field>
      <Field label="Cidade" htmlFor="city"><Input id="city" {...register('address.city')} /></Field>
      <Field label="UF" htmlFor="state">
        <Select id="state" {...register('address.state', { setValueAs: (v) => (v === '' ? undefined : v) })}>
          <option value="">—</option>{UF_LIST.map((uf) => <option key={uf}>{uf}</option>)}
        </Select>
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="animate-spin" />} Salvar</Button>
      </div>
    </form>
  );
}

export default function BranchesPage() {
  const can = useCan();
  const t = useServerTable('branches');
  const [editing, setEditing] = React.useState<Branch | 'new' | null>(null);
  const toggle = useToggleActive('branches', 'Filial', ['branches']);
  const q = useQuery({ queryKey: ['branches', t.query], queryFn: () => api<Paginated<Branch>>(`/branches${qs(t.query)}`), placeholderData: keepPreviousData });

  const columns = React.useMemo<ColumnDef<Branch, unknown>[]>(() => [
    { accessorKey: 'code', header: 'Código', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
    { accessorKey: 'name', header: 'Nome', enableHiding: false },
    { id: 'company', accessorFn: (b) => b.company?.tradeName, header: 'Empresa' },
    { id: 'city', accessorFn: (b) => (b.address?.city ? `${b.address.city}/${b.address.state ?? ''}` : '—'), header: 'Cidade/UF' },
    { accessorKey: 'cnpj', header: 'CNPJ', cell: ({ getValue }) => (getValue() ? formatCNPJ(getValue() as string) : '—') },
    { accessorKey: 'active', header: 'Situação', cell: ({ getValue }) => <StatusBadge active={getValue() as boolean} /> },
    {
      id: 'actions', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => can('admin.branches.write') && (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label={`Editar ${row.original.name}`} onClick={() => setEditing(row.original)}><Pencil /></Button>
          <Button size="icon" variant="ghost" aria-label={`${row.original.active ? 'Inativar' : 'Reativar'} ${row.original.name}`}
            onClick={() => confirm(`${row.original.active ? 'Inativar' : 'Reativar'} a filial ${row.original.name}?`) && toggle.mutate(row.original)}>
            <Power className={row.original.active ? 'text-alert' : 'text-ok'} />
          </Button>
        </div>
      ),
    },
  ], [can, toggle]);

  async function exportCsv() {
    const all = await api<Paginated<Branch>>(`/branches${qs({ ...t.query, page: 1, pageSize: 200 })}`);
    downloadCsv('filiais.csv', ['Código', 'Nome', 'Empresa', 'Cidade', 'UF', 'Situação'], all.data.map((b) => [b.code, b.name, b.company?.tradeName, b.address?.city, b.address?.state, b.active ? 'Ativo' : 'Inativo']));
  }

  return (
    <RequirePermission permission="admin.branches.read">
      <PageHeader title="Filiais" description="Unidades operacionais de cada empresa." actions={can('admin.branches.write') && <Button onClick={() => setEditing('new')}><Plus /> Nova filial</Button>} />
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error?.message} table={t} onExport={exportCsv} />
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'Nova filial' : `Editar ${editing.name}`} className="max-w-2xl"><BranchForm branch={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
    </RequirePermission>
  );
}
