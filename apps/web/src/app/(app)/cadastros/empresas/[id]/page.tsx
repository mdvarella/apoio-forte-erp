'use client';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { formatCNPJ } from '@af/shared';
import { AuditHistory } from '@/components/audit-history';
import { RequirePermission } from '@/components/guard';
import { PageHeader, StatusBadge } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useCan } from '@/lib/session';
import type { Company } from '@/lib/types';
import { CompanyForm } from '../company-form';

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const [editing, setEditing] = React.useState(false);
  const q = useQuery({ queryKey: ['company', id], queryFn: () => api<Company>(`/companies/${id}`) });
  const c = q.data;

  return (
    <RequirePermission permission="admin.companies.read">
      <Link href="/cadastros/empresas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Empresas</Link>
      {q.error && <p className="text-alert">{q.error.message}</p>}
      {c && (
        <>
          <PageHeader
            favorite={false}
            title={c.tradeName}
            description={`${c.legalName} · CNPJ ${formatCNPJ(c.cnpj)}`}
            actions={can('admin.companies.write') && <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Editar</Button>}
          />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader><CardTitle>Dados cadastrais</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Situação</dt><dd><StatusBadge active={c.active} /></dd>
                  <dt className="text-muted-foreground">IE</dt><dd>{c.stateRegistration || '—'}</dd>
                  <dt className="text-muted-foreground">IM</dt><dd>{c.municipalRegistration || '—'}</dd>
                  <dt className="text-muted-foreground">E-mail</dt><dd>{c.email || '—'}</dd>
                  <dt className="text-muted-foreground">Telefone</dt><dd>{c.phone || '—'}</dd>
                  <dt className="text-muted-foreground">Cidade</dt><dd>{c.address?.city ? `${c.address.city}/${c.address.state ?? ''}` : '—'}</dd>
                  <dt className="text-muted-foreground">Fuso</dt><dd>{c.timezone}</dd>
                  <dt className="text-muted-foreground">Versão</dt><dd>{c.version}</dd>
                </dl>
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Filiais</CardTitle></CardHeader>
              <CardContent>
                {c.branches?.length ? (
                  <ul className="divide-y divide-border text-sm">
                    {c.branches.map((b) => (
                      <li key={b.id} className="flex items-center justify-between py-2">
                        <span><span className="mr-2 font-mono text-xs text-muted-foreground">{b.code}</span>{b.name}</span>
                        <StatusBadge active={b.active} />
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">Nenhuma filial visível. <Link href="/cadastros/filiais" className="text-primary underline">Cadastrar filial</Link></p>}
              </CardContent>
            </Card>
            <Card className="lg:col-span-3">
              <CardHeader><CardTitle>Histórico de alterações</CardTitle></CardHeader>
              <CardContent><AuditHistory entity="company" entityId={c.id} /></CardContent>
            </Card>
          </div>
          <Dialog open={editing} onOpenChange={setEditing}>
            <DialogContent title={`Editar ${c.tradeName}`} className="max-w-2xl"><CompanyForm company={c} onDone={() => setEditing(false)} /></DialogContent>
          </Dialog>
        </>
      )}
    </RequirePermission>
  );
}
