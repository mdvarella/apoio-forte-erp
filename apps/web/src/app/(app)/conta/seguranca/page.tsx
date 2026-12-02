'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import QRCode from 'qrcode';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { changePasswordSchema } from '@af/shared';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { useSession } from '@/lib/session';
import { formatDateTime } from '@/lib/utils';

const pwForm = changePasswordSchema.extend({ confirm: z.string() }).refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'As senhas não conferem' });

function ChangePassword() {
  const form = useForm<z.infer<typeof pwForm>>({ resolver: zodResolver(pwForm), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const save = useMutation({
    mutationFn: (v: z.infer<typeof pwForm>) => api('/auth/change-password', { method: 'POST', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } }),
    onSuccess: () => { toast.success('Senha alterada. Suas outras sessões foram encerradas.'); form.reset(); },
    onError: (e) => applyServerErrors(e, form.setError),
    meta: { silent: true },
  });
  const e = form.formState.errors;
  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-3">
      <Field label="Senha atual" htmlFor="cur" error={e.currentPassword?.message}><Input id="cur" type="password" autoComplete="current-password" {...form.register('currentPassword')} /></Field>
      <Field label="Nova senha" htmlFor="new" error={e.newPassword?.message} hint="Mín. 12 caracteres, com maiúscula, minúscula e número."><Input id="new" type="password" autoComplete="new-password" {...form.register('newPassword')} /></Field>
      <Field label="Confirmar nova senha" htmlFor="conf" error={e.confirm?.message}><Input id="conf" type="password" autoComplete="new-password" {...form.register('confirm')} /></Field>
      <Button type="submit" disabled={save.isPending}>Alterar senha</Button>
    </form>
  );
}

function Mfa() {
  const me = useSession();
  const qc = useQueryClient();
  const [setup, setSetup] = React.useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = React.useState('');
  const start = useMutation({
    mutationFn: () => api<{ secret: string; otpauthUrl: string }>('/auth/mfa/setup', { method: 'POST' }),
    onSuccess: async (r) => setSetup({ secret: r.secret, qr: await QRCode.toDataURL(r.otpauthUrl, { margin: 1, width: 200 }) }),
  });
  const enable = useMutation({
    mutationFn: () => api('/auth/mfa/enable', { method: 'POST', body: { code } }),
    onSuccess: () => { toast.success('Verificação em duas etapas ativada.'); setSetup(null); setCode(''); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const disable = useMutation({
    mutationFn: () => api('/auth/mfa/disable', { method: 'POST', body: { code } }),
    onSuccess: () => { toast.success('Verificação em duas etapas desativada.'); setCode(''); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });

  if (me.mfaEnabled) {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm"><ShieldCheck className="size-4 text-ok" /> Ativa. Um código do aplicativo será solicitado a cada login.</p>
        <div className="flex max-w-sm gap-2">
          <Input aria-label="Código atual para desativar" placeholder="Código de 6 dígitos" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          <Button variant="destructive" disabled={code.length !== 6 || disable.isPending} onClick={() => disable.mutate()}><ShieldOff /> Desativar</Button>
        </div>
      </div>
    );
  }
  if (!setup) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Proteja sua conta exigindo um código de um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password etc.).</p>
        <Button onClick={() => start.mutate()} disabled={start.isPending}><ShieldCheck /> Configurar</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR Code para o aplicativo autenticador" className="size-[200px] rounded border border-border bg-white" />
      <div className="space-y-3">
        <p className="text-sm">1. Escaneie o QR Code no aplicativo autenticador.<br />Ou digite a chave: <code className="break-all rounded bg-muted px-1 text-xs">{setup.secret}</code></p>
        <p className="text-sm">2. Informe o código gerado para confirmar:</p>
        <div className="flex gap-2">
          <Input aria-label="Código de confirmação" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className="w-36 text-center tracking-widest" />
          <Button disabled={code.length !== 6 || enable.isPending} onClick={() => enable.mutate()}>Ativar</Button>
        </div>
      </div>
    </div>
  );
}

export default function SecurityPage() {
  const me = useSession();
  return (
    <>
      <PageHeader title="Minha conta e segurança" description={`${me.name} · ${me.email}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Verificação em duas etapas (MFA)</CardTitle></CardHeader>
          <CardContent><Mfa /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Alterar senha</CardTitle></CardHeader>
          <CardContent><ChangePassword /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Acesso</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>Último login: {formatDateTime(me.lastLoginAt)}</p>
            <div className="flex flex-wrap gap-1">
              {me.roles.map((r, i) => <Badge key={i} variant="info">{r.role.name} · {r.branch?.name ?? r.company?.tradeName ?? 'Toda a organização'}</Badge>)}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
