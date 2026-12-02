'use client';
import * as D from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { Building2, CornerDownLeft, FileText, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { api, qs } from '@/lib/api';
import { allNavItems } from '@/lib/navigation';
import { useCan } from '@/lib/session';
import type { Company, Paginated } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Result { key: string; label: string; hint: string; href: string; icon: React.ReactNode }

/** Pesquisa global (Ctrl+K): telas do menu e empresas cadastradas. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const can = useCan();
  const [term, setTerm] = React.useState('');
  const [active, setActive] = React.useState(0);
  React.useEffect(() => { if (!open) { setTerm(''); setActive(0); } }, [open]);

  const companies = useQuery({
    queryKey: ['palette-companies', term],
    queryFn: () => api<Paginated<Company>>(`/companies${qs({ search: term, pageSize: 5 })}`),
    enabled: open && term.trim().length >= 2 && can('admin.companies.read'),
  });

  const t = term.trim().toLowerCase();
  const results: Result[] = [
    ...allNavItems()
      .filter((i) => can(i.permission) && (!t || `${i.module} ${i.label}`.toLowerCase().includes(t)))
      .map((i) => ({ key: i.href, label: i.label, hint: i.module, href: i.href, icon: <FileText className="size-4" /> })),
    ...(companies.data?.data ?? []).map((c) => ({ key: c.id, label: c.tradeName, hint: 'Empresa', href: `/cadastros/empresas/${c.id}`, icon: <Building2 className="size-4" /> })),
  ];

  function go(r?: Result) {
    if (!r) return;
    onOpenChange(false);
    router.push(r.href);
  }

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <D.Content aria-describedby={undefined} className="fixed left-1/2 top-[15vh] z-50 w-[95vw] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface shadow-2xl">
          <D.Title className="sr-only">Pesquisa global</D.Title>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              autoFocus
              value={term}
              onChange={(e) => { setTerm(e.target.value); setActive(0); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                if (e.key === 'Enter') { e.preventDefault(); go(results[active]); }
              }}
              placeholder="Buscar telas, empresas…"
              aria-label="Termo de pesquisa"
              className="h-12 flex-1 bg-transparent text-sm outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-80 overflow-y-auto p-1">
            {results.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">Nenhum resultado.</li>}
            {results.map((r, i) => (
              <li key={r.key} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn('flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm', i === active && 'bg-muted')}
                >
                  {r.icon}
                  <span className="flex-1">{r.label}</span>
                  <span className="text-xs text-muted-foreground">{r.hint}</span>
                  {i === active && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
                </button>
              </li>
            ))}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
