'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, Loader2, Lock, Pencil, Plus, Power, Trash2, Unlock } from 'lucide-react';
import * as React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { passwordSchema, roleAssignmentSchema } from '@af/shared';
import { DataTable, useServerTable } from '@/components/data-table';
import { RequirePermission } from '@/components/guard';
import { PageHeader, StatusBadge } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { api, qs } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { useCan, useSession } from '@/lib/session';
import type { Branch, Company, Paginated, Role, UserRow } from '@/lib/types';
import { useToggleActive } from '@/lib/use-toggle-active';
import { formatDateTime } from '@/lib/utils';

const formSchema = z.object({
  name: z.string().trim().min(3, 'Nome obrigatório').max(120),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().optional(),
  roles: z.array(roleAssignmentSchema.extend({ roleId: z.string().uuid('Selecione o perfil') })).min(1, 'Atribua ao menos um perfil'),
});
type FormValues = z.infer<typeof formSchema>;

function UserForm({ user, onDone }: { user?: UserRow; onDone: () => void }) {
  const qc = useQueryClient();
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<Role[]>('/roles') });
  const companies = useQuery({ queryKey: ['companies', 'options'], queryFn: () => api<Paginated<Company>>('/companies?pageSize=200') });
  const branches = useQuery({ queryKey: ['branches', 'options'], queryFn: () => api<Paginated<Branch>>('/branches?pageSize=200') });
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: user
      ? { name: user.name, email: user.email, roles: user.roles.map((r) => ({ roleId: r.roleId, companyId: r.companyId, branchId: r.branchId })) }
      : { name: '', email: '', password: '', roles: [{ roleId: '', companyId: null, branchId: null }] },
  });
  const { register, control, watch, formState: { errors, isSubmitting } } = form;
  const fa = useFieldArray({ control, name: 'roles' });

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const roles = v.roles.map((r) => ({ roleId: r.roleId, companyId: r.companyId || null, branchId: r.branchId || null }));
      if (user) return api(`/users/${user.id}`, { method: 'PATCH', body: { name: v.name, roles, version: user.version } });
      const pw = passwordSchema.safeParse(v.password ?? '');
      if (!pw.success) { form.setError('password', { message: pw.error.issues[0].message }); throw new Error('validation'); }
      return api('/users', { method: 'POST', body: { name: v.name, email: v.email, password: v.password, roles } });
    },
    onSuccess: () => { toast.success(user ? 'Usuário atualizado.' : 'Usuário criado.'); void qc.invalidateQueries({ queryKey: ['users'] }); onDone(); },
    onError: (e) => { if (e.message !== 'validation') applyServerErrors(e, form.setError); },
    meta: { silent: true },
  });

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutateAsync(v).catch(() => undefined))} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome *" htmlFor="name" error={errors.name?.message}><Input id="name" aria-invalid={!!errors.name} {...register('name')} /></Field>
        <Field label="E-mail *" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" disabled={!!user} aria-invalid={!!errors.email} {...register('email')} /></Field>
        {!user && (
          <Field label="Senha inicial *" htmlFor="password" error={errors.password?.message} hint="Mín. 12 caracteres, com maiúscula, minúscula e número." className="sm:col-span-2">
            <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
          </Field>
        )}
      </div>
      <fieldset className="space-y-2 rounded-md border border-border p-3">
        <legend className="px-1 text-sm font-medium">Perfis e abrangência</legend>
        <p className="text-xs text-muted-foreground">Sem empresa = toda a organização. Com empresa = a empresa e suas filiais. Com filial = somente a filial.</p>
        {fa.fields.map((f, i) => {
          const companyId = watch(`roles.${i}.companyId`);
          return (
            <div key={f.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Select aria-label={`Perfil ${i + 1}`} aria-invalid={!!errors.roles?.[i]?.roleId} {...register(`roles.${i}.roleId`)}>
                <option value="">Perfil…</option>
                {roles.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
              <Select aria-label={`Empresa do perfil ${i + 1}`} {...register(`roles.${i}.companyId`, { setValueAs: (v) => v || null, onChange: () => form.setValue(`roles.${i}.branchId`, null) })}>
                <option value="">Toda a organização</option>
                {companies.data?.data.map((c) => <option key={c.id} value={c.id}>{c.tradeName}</option>)}
              </Select>
              <Select aria-label={`Filial do perfil ${i + 1}`} disabled={!companyId} {...register(`roles.${i}.branchId`, { setValueAs: (v) => v || null })}>
                <option value="">Todas as filiais</option>
                {branches.data?.data.filter((b) => b.companyId === companyId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
              <Button type="button" variant="ghost" size="icon" aria-label="Remover perfil" disabled={fa.fields.length === 1} onClick={() => fa.remove(i)}><Trash2 /></Button>
            </div>
          );
        })}
        {errors.roles?.message && <p className="text-xs text-alert">{errors.roles.message}</p>}
        <Button type="button" variant="outline" size="sm" onClick={() => fa.append({ roleId: '', companyId: null, branchId: null })}><Plus /> Adicionar perfil</Button>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="animate-spin" />} Salvar</Button>
      </div>
    </form>
  );
}

function ResetPasswordForm({ user, onDone }: { user: UserRow; onDone: () => void }) {
  const form = useForm<{ password: string }>({ resolver: zodResolver(z.object({ password: passwordSchema })), defaultValues: { password: '' } });
  const save = useMutation({
    mutationFn: (v: { password: string }) => api(`/users/${user.id}/reset-password`, { method: 'POST', body: v }),
    onSuccess: () => { toast.success('Senha redefinida. As sessões do usuário foram encerradas.'); onDone(); },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-3">
      <Field label="Nova senha" htmlFor="newpw" error={form.formState.errors.password?.message} hint="Comunique a senha ao usuário por canal seguro.">
        <Input id="newpw" type="password" autoComplete="new-password" {...form.register('password')} />
      </Field>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" disabled={save.isPending}>Redefinir</Button></div>
    </form>
  );
}

export default function UsersPage() {
  const can = useCan();
  const me = useSession();
  const qc = useQueryClient();
  const t = useServerTable('users');
  const [editing, setEditing] = React.useState<UserRow | 'new' | null>(null);
  const [resetting, setResetting] = React.useState<UserRow | null>(null);
  const toggle = useToggleActive('users', 'Usuário', ['users']);
  const unlock = useMutation({ mutationFn: (id: string) => api(`/users/${id}/unlock`, { method: 'POST' }), onSuccess: () => { toast.success('Usuário desbloqueado.'); void qc.invalidateQueries({ queryKey: ['users'] }); } });
  const q = useQuery({ queryKey: ['users', t.query], queryFn: () => api<Paginated<UserRow>>(`/users${qs(t.query)}`), placeholderData: keepPreviousData });
  const canWrite = can('admin.users.write');

  const columns = React.useMemo<ColumnDef<UserRow, unknown>[]>(() => [
    { accessorKey: 'name', header: 'Nome', enableHiding: false },
    { accessorKey: 'email', header: 'E-mail' },
    {
      id: 'roles', header: 'Perfis', enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roles.map((r) => <Badge key={r.id} variant="info" title={r.branch?.name ?? r.company?.tradeName ?? 'Toda a organização'}>{r.role.name}{r.company ? ` · ${r.branch?.name ?? r.company.tradeName}` : ''}</Badge>)}
        </div>
      ),
    },
    { accessorKey: 'mfaEnabled', header: 'MFA', cell: ({ getValue }) => (getValue() ? <Badge variant="ok">Ativo</Badge> : <Badge>Inativo</Badge>) },
    { accessorKey: 'lastLoginAt', header: 'Último acesso', cell: ({ getValue }) => formatDateTime(getValue() as string) },
    {
      accessorKey: 'active', header: 'Situação',
      cell: ({ row }) => row.original.lockedUntil && new Date(row.original.lockedUntil) > new Date() ? <Badge variant="alert"><Lock className="mr-1 size-3" /> Bloqueado</Badge> : <StatusBadge active={row.original.active} />,
    },
    {
      id: 'actions', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => canWrite && (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label={`Editar ${row.original.name}`} onClick={() => setEditing(row.original)}><Pencil /></Button>
          {row.original.id !== me.id && <Button size="icon" variant="ghost" aria-label={`Redefinir senha de ${row.original.name}`} onClick={() => setResetting(row.original)}><KeyRound /></Button>}
          {row.original.lockedUntil && new Date(row.original.lockedUntil) > new Date() && <Button size="icon" variant="ghost" aria-label={`Desbloquear ${row.original.name}`} onClick={() => unlock.mutate(row.original.id)}><Unlock /></Button>}
          {row.original.id !== me.id && (
            <Button size="icon" variant="ghost" aria-label={`${row.original.active ? 'Inativar' : 'Reativar'} ${row.original.name}`}
              onClick={() => confirm(`${row.original.active ? 'Inativar' : 'Reativar'} o usuário ${row.original.name}?`) && toggle.mutate(row.original)}>
              <Power className={row.original.active ? 'text-alert' : 'text-ok'} />
            </Button>
          )}
        </div>
      ),
    },
  ], [canWrite, me.id, toggle, unlock]);

  return (
    <RequirePermission permission="admin.users.read">
      <PageHeader title="Usuários" description="Acesso ao sistema, perfis e abrangência por empresa/filial." actions={canWrite && <Button onClick={() => setEditing('new')}><Plus /> Novo usuário</Button>} />
      <DataTable columns={columns} data={q.data} loading={q.isLoading} error={q.error?.message} table={t} />
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'Novo usuário' : `Editar ${editing.name}`} className="max-w-3xl"><UserForm user={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <Dialog open={!!resetting} onOpenChange={(o) => !o && setResetting(null)}>
        {resetting && <DialogContent title={`Redefinir senha de ${resetting.name}`}><ResetPasswordForm user={resetting} onDone={() => setResetting(null)} /></DialogContent>}
      </Dialog>
    </RequirePermission>
  );
}
