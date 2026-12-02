'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from './api';

/** Inativa/reativa um registro respeitando o controle de versão (sem exclusão física). */
export function useToggleActive(resource: 'companies' | 'branches' | 'users', label: string, invalidate: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (r: { id: string; active: boolean; version: number }) =>
      api(`/${resource}/${r.id}/${r.active ? 'deactivate' : 'reactivate'}`, { method: 'POST', body: { version: r.version } }),
    onSuccess: (_d, r) => {
      toast.success(`${label} ${r.active ? 'inativado(a)' : 'reativado(a)'}.`);
      invalidate.forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
    },
  });
}
