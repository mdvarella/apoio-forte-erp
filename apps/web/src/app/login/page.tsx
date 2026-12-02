'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { loginSchema } from '@af/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';

const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, 'Informe os 6 dígitos do aplicativo autenticador') });

function safeNext(v: string | null): string {
  return v && v.startsWith('/') && !v.startsWith('//') ? v : '/dashboard';
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [mfaToken, setMfaToken] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const mfa = useForm<z.infer<typeof codeSchema>>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  async function onLogin(v: z.input<typeof loginSchema>) {
    setError(null);
    try {
      const r = await api<{ mfaRequired: boolean; mfaToken?: string }>('/auth/login', { method: 'POST', body: v });
      if (r.mfaRequired && r.mfaToken) setMfaToken(r.mfaToken);
      else router.replace(next);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível conectar ao servidor.');
    }
  }

  async function onMfa(v: z.infer<typeof codeSchema>) {
    setError(null);
    try {
      await api('/auth/mfa/verify', { method: 'POST', body: { mfaToken, code: v.code } });
      router.replace(next);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível conectar ao servidor.');
      if (e instanceof ApiError && /expirada/.test(e.message)) setMfaToken(null);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-lg">
      {!mfaToken ? (
        <form onSubmit={form.handleSubmit(onLogin)} noValidate className="space-y-4">
          <div className="flex items-center gap-2"><LockKeyhole className="size-5 text-primary" /><h1 className="text-lg font-semibold">Acessar o sistema</h1></div>
          <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="username" autoFocus aria-invalid={!!form.formState.errors.email} {...form.register('email')} />
          </Field>
          <Field label="Senha" htmlFor="password" error={form.formState.errors.password?.message}>
            <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!form.formState.errors.password} {...form.register('password')} />
          </Field>
          {error && <p role="alert" className="rounded-md bg-alert/10 p-2 text-sm text-alert">{error}</p>}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" />} Entrar
          </Button>
        </form>
      ) : (
        <form onSubmit={mfa.handleSubmit(onMfa)} noValidate className="space-y-4">
          <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-ok" /><h1 className="text-lg font-semibold">Verificação em duas etapas</h1></div>
          <p className="text-sm text-muted-foreground">Digite o código gerado pelo seu aplicativo autenticador.</p>
          <Field label="Código" htmlFor="code" error={mfa.formState.errors.code?.message}>
            <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus className="text-center text-lg tracking-[0.5em]" {...mfa.register('code')} />
          </Field>
          {error && <p role="alert" className="rounded-md bg-alert/10 p-2 text-sm text-alert">{error}</p>}
          <Button type="submit" className="w-full" disabled={mfa.formState.isSubmitting}>Verificar</Button>
          <Button type="button" variant="link" className="w-full" onClick={() => { setMfaToken(null); setError(null); }}>Voltar</Button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-navy p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded bg-industrial text-lg font-black text-navy">AF</div>
          <div><div className="font-bold tracking-wide">APOIO FORTE</div><div className="text-xs uppercase tracking-widest text-industrial">ERP</div></div>
        </div>
        <div>
          <p className="text-3xl font-semibold leading-tight">Força para mover<br />grandes projetos.</p>
          <p className="mt-3 max-w-md text-sm text-white/70">Gestão integrada de locação de veículos, máquinas e equipamentos: frota, contratos, operação, manutenção e rentabilidade por ativo.</p>
        </div>
        <p className="text-xs text-white/70">© APOIO FORTE</p>
      </div>
      <div className="flex items-center justify-center bg-background p-6">
        <React.Suspense><LoginForm /></React.Suspense>
      </div>
    </div>
  );
}
