'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { companyCreateSchema, formatCNPJ, UF_LIST } from '@af/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import type { Company } from '@/lib/types';

type FormIn = z.input<typeof companyCreateSchema>;
type FormOut = z.output<typeof companyCreateSchema>;

export function CompanyForm({ company, onDone }: { company?: Company; onDone: () => void }) {
  const qc = useQueryClient();
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(companyCreateSchema),
    defaultValues: company
      ? {
          legalName: company.legalName, tradeName: company.tradeName, cnpj: formatCNPJ(company.cnpj),
          stateRegistration: company.stateRegistration ?? '', municipalRegistration: company.municipalRegistration ?? '',
          email: company.email ?? '', phone: company.phone ?? '', timezone: company.timezone,
          address: { city: company.address?.city ?? '', state: (company.address?.state || undefined) as (typeof UF_LIST)[number] | undefined, zipCode: company.address?.zipCode ?? '', street: company.address?.street ?? '', number: company.address?.number ?? '', district: company.address?.district ?? '' },
        }
      : { legalName: '', tradeName: '', cnpj: '', timezone: 'America/Sao_Paulo' },
  });
  const { register, formState: { errors, isSubmitting } } = form;

  const save = useMutation({
    mutationFn: (v: FormOut) =>
      company ? api<Company>(`/companies/${company.id}`, { method: 'PATCH', body: { ...v, version: company.version } }) : api<Company>('/companies', { method: 'POST', body: v }),
    onSuccess: () => {
      toast.success(company ? 'Empresa atualizada.' : 'Empresa cadastrada.');
      void qc.invalidateQueries({ queryKey: ['companies'] });
      void qc.invalidateQueries({ queryKey: ['company'] });
      void qc.invalidateQueries({ queryKey: ['audit'] });
      onDone();
    },
    onError: (e) => applyServerErrors(e, form.setError),
    meta: { silent: true },
  });

  const err = (k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], errors) as { message?: string } | undefined;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutateAsync(v).catch(() => undefined))} noValidate className="grid gap-3 sm:grid-cols-2">
      <Field label="Razão social *" htmlFor="legalName" error={err('legalName')?.message} className="sm:col-span-2">
        <Input id="legalName" aria-invalid={!!errors.legalName} {...register('legalName')} />
      </Field>
      <Field label="Nome fantasia *" htmlFor="tradeName" error={err('tradeName')?.message}>
        <Input id="tradeName" aria-invalid={!!errors.tradeName} {...register('tradeName')} />
      </Field>
      <Field label="CNPJ *" htmlFor="cnpj" error={err('cnpj')?.message}>
        <Input id="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" aria-invalid={!!errors.cnpj} {...register('cnpj')} />
      </Field>
      <Field label="Inscrição estadual" htmlFor="stateRegistration" error={err('stateRegistration')?.message}><Input id="stateRegistration" {...register('stateRegistration')} /></Field>
      <Field label="Inscrição municipal" htmlFor="municipalRegistration" error={err('municipalRegistration')?.message}><Input id="municipalRegistration" {...register('municipalRegistration')} /></Field>
      <Field label="E-mail" htmlFor="email" error={err('email')?.message}><Input id="email" type="email" aria-invalid={!!errors.email} {...register('email')} /></Field>
      <Field label="Telefone" htmlFor="phone" error={err('phone')?.message}><Input id="phone" {...register('phone')} /></Field>
      <Field label="Cidade" htmlFor="city" error={err('address.city')?.message}><Input id="city" {...register('address.city')} /></Field>
      <Field label="UF" htmlFor="state" error={err('address.state')?.message}>
        <Select id="state" {...register('address.state', { setValueAs: (v) => (v === '' ? undefined : v) })}>
          <option value="">—</option>
          {UF_LIST.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
        </Select>
      </Field>
      <Field label="CEP" htmlFor="zipCode" error={err('address.zipCode')?.message}><Input id="zipCode" inputMode="numeric" {...register('address.zipCode')} /></Field>
      <Field label="Fuso horário" htmlFor="timezone" error={err('timezone')?.message}>
        <Select id="timezone" {...register('timezone')}>
          {['America/Sao_Paulo', 'America/Manaus', 'America/Cuiaba', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Porto_Velho', 'America/Rio_Branco', 'America/Noronha'].map((tz) => <option key={tz}>{tz}</option>)}
        </Select>
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="animate-spin" />} Salvar</Button>
      </div>
    </form>
  );
}
