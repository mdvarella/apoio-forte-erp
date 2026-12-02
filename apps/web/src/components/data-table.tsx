'use client';
import * as M from '@radix-ui/react-dropdown-menu';
import { type ColumnDef, flexRender, getCoreRowModel, getSortedRowModel, type SortingState, useReactTable, type VisibilityState } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Columns3, Download, Loader2, Search } from 'lucide-react';
import * as React from 'react';
import { Button } from './ui/button';
import { DropdownContent, DropdownLabel } from './ui/dropdown';
import { Input } from './ui/input';

export interface ServerTableState { page: number; pageSize: number; search: string; includeInactive: boolean }

export function useServerTable(storageKey: string, initial: Partial<ServerTableState> = {}) {
  const [state, setState] = React.useState<ServerTableState>({ page: 1, pageSize: 20, search: '', includeInactive: false, ...initial });
  const [debounced, setDebounced] = React.useState(state.search);
  React.useEffect(() => { const t = setTimeout(() => setDebounced(state.search), 300); return () => clearTimeout(t); }, [state.search]);
  return { state, setState, query: { ...state, search: debounced }, storageKey };
}

interface Props<T> {
  columns: ColumnDef<T, unknown>[];
  data?: { data: T[]; total: number };
  loading?: boolean;
  error?: string;
  table: ReturnType<typeof useServerTable>;
  toolbar?: React.ReactNode;
  onExport?: () => void;
  emptyMessage?: string;
  showInactiveToggle?: boolean;
}

/**
 * Tabela padrão do ERP: busca, paginação no servidor, ordenação da página atual,
 * colunas personalizáveis (persistidas por usuário no navegador) e exportação CSV.
 */
export function DataTable<T>({ columns, data, loading, error, table: t, toolbar, onExport, emptyMessage = 'Nenhum registro encontrado.', showInactiveToggle = true }: Props<T>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [visibility, setVisibility] = React.useState<VisibilityState>({});
  React.useEffect(() => setVisibility(JSON.parse(localStorage.getItem(`af:cols:${t.storageKey}`) ?? '{}')), [t.storageKey]);
  React.useEffect(() => localStorage.setItem(`af:cols:${t.storageKey}`, JSON.stringify(visibility)), [visibility, t.storageKey]);

  const rt = useReactTable({
    data: data?.data ?? [],
    columns,
    state: { sorting, columnVisibility: visibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
  });

  const { page, pageSize } = t.state;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Buscar na tabela"
            placeholder="Buscar…"
            className="pl-8"
            value={t.state.search}
            onChange={(e) => t.setState((s) => ({ ...s, search: e.target.value, page: 1 }))}
          />
        </div>
        {showInactiveToggle && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={t.state.includeInactive} onChange={(e) => t.setState((s) => ({ ...s, includeInactive: e.target.checked, page: 1 }))} />
            Mostrar inativos
          </label>
        )}
        <div className="flex-1" />
        {toolbar}
        <M.Root>
          <M.Trigger asChild><Button variant="outline" size="sm"><Columns3 /> Colunas</Button></M.Trigger>
          <DropdownContent>
            <DropdownLabel>Colunas visíveis</DropdownLabel>
            {rt.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
              <M.CheckboxItem
                key={c.id}
                checked={c.getIsVisible()}
                onCheckedChange={(v) => c.toggleVisibility(!!v)}
                onSelect={(e) => e.preventDefault()}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-muted"
              >
                <span className="grid size-4 place-items-center rounded border border-border">{c.getIsVisible() && <Check className="size-3" />}</span>
                {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
              </M.CheckboxItem>
            ))}
          </DropdownContent>
        </M.Root>
        {onExport && <Button variant="outline" size="sm" onClick={onExport} disabled={!total}><Download /> CSV</Button>}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            {rt.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <th key={h.id} scope="col" className="whitespace-nowrap px-3 py-2 font-medium" aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}>
                      {h.column.getCanSort() ? (
                        <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-foreground" onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === 'asc' ? <ArrowUp className="size-3" /> : sorted === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={columns.length} className="p-8 text-center text-muted-foreground"><Loader2 className="mx-auto size-5 animate-spin" aria-label="Carregando" /></td></tr>
            )}
            {!loading && error && <tr><td colSpan={columns.length} className="p-8 text-center text-alert">{error}</td></tr>}
            {!loading && !error && rt.getRowModel().rows.length === 0 && (
              <tr><td colSpan={columns.length} className="p-8 text-center text-muted-foreground">{emptyMessage}</td></tr>
            )}
            {!loading && rt.getRowModel().rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                {r.getVisibleCells().map((c) => <td key={c.id} className="px-3 py-2 align-middle">{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{total ? `${from}–${Math.min(page * pageSize, total)} de ${total}` : '0 registros'}</span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">
            Por página
            <select className="h-8 rounded border border-border bg-surface px-1" value={pageSize} onChange={(e) => t.setState((s) => ({ ...s, pageSize: Number(e.target.value), page: 1 }))}>
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <Button variant="outline" size="icon" aria-label="Página anterior" disabled={page <= 1} onClick={() => t.setState((s) => ({ ...s, page: s.page - 1 }))}><ChevronLeft /></Button>
          <span>{page} / {pages}</span>
          <Button variant="outline" size="icon" aria-label="Próxima página" disabled={page >= pages} onClick={() => t.setState((s) => ({ ...s, page: s.page + 1 }))}><ChevronRight /></Button>
        </div>
      </div>
    </div>
  );
}
