'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Save } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { RequirePermission } from '@/components/guard';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useCan } from '@/lib/session';
import type { Role } from '@/lib/types';
import { cn } from '@/lib/utils';

interface PermissionDef { code: string; description: string; module: string }
const MODULE_LABELS: Record<string, string> = { admin: 'Administração', audit: 'Auditoria', dashboard: 'Painel' };

function NewRoleForm({ onDone }: { onDone: (r: Role) => void }) {
  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const create = useMutation({ mutationFn: () => api<Role>('/roles', { method: 'POST', body: { code: code.toUpperCase(), name, permissions: [] } }), onSuccess: (r) => { toast.success('Perfil criado.'); onDone(r); } });
  return (
    <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-3">
      <Field label="Código" htmlFor="rcode" hint="MAIÚSCULAS, números e _"><Input id="rcode" value={code} onChange={(e) => setCode(e.target.value)} required /></Field>
      <Field label="Nome" htmlFor="rname"><Input id="rname" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
      <div className="flex justify-end"><Button type="submit" disabled={create.isPending}>Criar</Button></div>
    </form>
  );
}

export default function RolesPage() {
  const can = useCan();
  const qc = useQueryClient();
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<Role[]>('/roles') });
  const catalog = useQuery({ queryKey: ['permissions'], queryFn: () => api<PermissionDef[]>('/permissions') });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Set<string>>(new Set());
  const [creating, setCreating] = React.useState(false);
  const selected = roles.data?.find((r) => r.id === selectedId) ?? roles.data?.[0];
  React.useEffect(() => { if (selected) setDraft(new Set(selected.permissions)); }, [selected]);

  const editable = can('admin.roles.write') && selected && selected.code !== 'ADMIN';
  const dirty = selected && (draft.size !== selected.permissions.length || selected.permissions.some((p) => !draft.has(p)));
  const save = useMutation({
    mutationFn: () => api(`/roles/${selected!.id}`, { method: 'PATCH', body: { permissions: [...draft], version: selected!.version } }),
    onSuccess: () => { toast.success('Permissões atualizadas.'); void qc.invalidateQueries({ queryKey: ['roles'] }); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });

  const grouped = (catalog.data ?? []).reduce<Record<string, PermissionDef[]>>((acc, p) => { (acc[p.module] ??= []).push(p); return acc; }, {});

  return (
    <RequirePermission permission="admin.roles.read">
      <PageHeader title="Perfis e permissões" description="Controle de acesso por módulo e ação." actions={can('admin.roles.write') && <Button onClick={() => setCreating(true)}><Plus /> Novo perfil</Button>} />
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardContent className="p-1">
            <ul role="listbox" aria-label="Perfis">
              {roles.data?.map((r) => (
                <li key={r.id} role="option" aria-selected={selected?.id === r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)} className={cn('flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm hover:bg-muted', selected?.id === r.id && 'bg-muted font-medium')}>
                    <span>{r.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">{r.code === 'ADMIN' && <Lock className="size-3" />}{r.assignments} usuário(s)</span>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        {selected && (
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>{selected.name} <Badge className="ml-2 font-mono">{selected.code}</Badge></CardTitle>
                <p className="text-sm text-muted-foreground">{selected.description}</p>
                {selected.code === 'ADMIN' && <p className="mt-1 text-xs text-muted-foreground">Perfil protegido: possui todas as permissões e não pode ser alterado.</p>}
              </div>
              {editable && <Button disabled={!dirty || save.isPending} onClick={() => save.mutate()}><Save /> Salvar</Button>}
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(grouped).map(([mod, perms]) => (
                <fieldset key={mod}>
                  <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{MODULE_LABELS[mod] ?? mod}</legend>
                  <div className="grid gap-1 sm:grid-cols-2">
                    {perms.map((p) => (
                      <label key={p.code} className={cn('flex items-center gap-2 rounded px-2 py-1 text-sm', editable && 'hover:bg-muted')}>
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={draft.has(p.code)}
                          onChange={(e) => setDraft((d) => { const n = new Set(d); if (e.target.checked) n.add(p.code); else n.delete(p.code); return n; })}
                        />
                        <span>{p.description}</span>
                        <span className="ml-auto font-mono text-[10px] text-muted-foreground">{p.code}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <p className="text-xs text-muted-foreground">As permissões dos módulos das próximas fases serão adicionadas a este catálogo à medida que forem implementadas.</p>
            </CardContent>
          </Card>
        )}
      </div>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent title="Novo perfil"><NewRoleForm onDone={(r) => { setCreating(false); void qc.invalidateQueries({ queryKey: ['roles'] }); setSelectedId(r.id); }} /></DialogContent>
      </Dialog>
    </RequirePermission>
  );
}
