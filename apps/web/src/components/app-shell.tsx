'use client';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, KeyRound, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Star, Sun, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import * as React from 'react';
import { api } from '@/lib/api';
import { allNavItems, findNav, NAVIGATION } from '@/lib/navigation';
import { useCan, useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from './ui/dropdown';
import { CommandPalette } from './command-palette';

const FAV_KEY = 'af:favorites';
const COLLAPSE_KEY = 'af:sidebar-collapsed';

/** Favoritos por navegador, sincronizados entre componentes via evento. */
export function useFavorites() {
  const [favs, setFavs] = React.useState<string[]>([]);
  React.useEffect(() => {
    const load = () => setFavs(JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]'));
    load();
    window.addEventListener('af:favorites', load);
    return () => window.removeEventListener('af:favorites', load);
  }, []);
  const toggle = React.useCallback((href: string) => {
    const prev: string[] = JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]');
    const next = prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href];
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('af:favorites'));
  }, []);
  return { favs, toggle };
}

function Sidebar({ collapsed, mobileOpen, onNavigate, favs }: { collapsed: boolean; mobileOpen: boolean; onNavigate: () => void; favs: string[] }) {
  const pathname = usePathname();
  const can = useCan();
  const current = findNav(pathname).module?.code;
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => { if (current) setOpen((o) => ({ ...o, [current]: true })); }, [current]);
  const favItems = allNavItems().filter((i) => favs.includes(i.href) && can(i.permission));

  return (
    <aside
      aria-label="Menu principal"
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex flex-col bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground transition-[width] lg:static',
        collapsed ? 'lg:w-16' : 'lg:w-64',
        mobileOpen ? 'w-64' : 'w-0 overflow-hidden lg:overflow-visible',
      )}
    >
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-white/10 px-4">
        <div className="grid size-8 shrink-0 place-items-center rounded bg-industrial font-black text-navy">AF</div>
        {!collapsed && (
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-wide text-white">APOIO FORTE</div>
            <div className="text-[10px] uppercase tracking-widest text-industrial">ERP</div>
          </div>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto py-2 text-sm">
        {favItems.length > 0 && !collapsed && (
          <div className="mb-2 border-b border-white/10 pb-2">
            <div className="px-4 py-1 text-[10px] uppercase tracking-wider text-white/70">Favoritos</div>
            {favItems.map((i) => (
              <Link key={i.href} href={i.href} onClick={onNavigate} className={cn('flex items-center gap-2 px-4 py-1.5 hover:bg-white/10', pathname.startsWith(i.href) && 'text-industrial')}>
                <Star className="size-3.5 fill-industrial text-industrial" /> {i.label}
              </Link>
            ))}
          </div>
        )}
        {NAVIGATION.map((m) => {
          const items = m.items.filter((i) => can(i.permission));
          const available = items.length > 0;
          const Icon = m.icon;
          const isOpen = open[m.code];
          return (
            <div key={m.code}>
              <button
                type="button"
                disabled={!available}
                aria-expanded={available ? !!isOpen : undefined}
                title={available ? m.label : `${m.label} — previsto para a Fase ${m.phase}`}
                onClick={() => setOpen((o) => ({ ...o, [m.code]: !o[m.code] }))}
                className={cn('flex w-full items-center gap-3 px-4 py-2 text-left', available ? 'hover:bg-white/10' : 'cursor-not-allowed opacity-45', current === m.code && 'text-white')}
              >
                <Icon className="size-4 shrink-0" />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate"><span className="mr-1 text-white/70">{m.code}</span>{m.label}</span>
                    {available ? (isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />) : <span className="text-[10px] text-white/75">Fase {m.phase}</span>}
                  </>
                )}
              </button>
              {available && isOpen && !collapsed && (
                <ul className="pb-1">
                  {items.map((i) => (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        onClick={onNavigate}
                        aria-current={pathname.startsWith(i.href) ? 'page' : undefined}
                        className={cn('block py-1.5 pl-11 pr-4 hover:bg-white/10', pathname.startsWith(i.href) && 'border-l-2 border-industrial bg-white/5 text-white')}
                      >
                        {i.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      {!collapsed && <div className="border-t border-white/10 px-4 py-2 text-[10px] text-white/70">Força para mover grandes projetos.</div>}
    </aside>
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const { module, item } = findNav(pathname);
  return (
    <nav aria-label="Trilha de navegação" className="hidden min-w-0 items-center gap-1 text-sm text-muted-foreground md:flex">
      <Link href="/dashboard" className="hover:text-foreground">Início</Link>
      {module && <><ChevronRight className="size-3.5" /><span>{module.label}</span></>}
      {item && <><ChevronRight className="size-3.5" /><span className="truncate text-foreground">{item.label}</span></>}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const { favs } = useFavorites();

  React.useEffect(() => setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'), []);
  const toggleCollapse = React.useCallback(() => setCollapsed((c) => { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); return !c; }), []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(true); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleCollapse(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapse]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    qc.clear();
    router.replace('/login');
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-2">Pular para o conteúdo</a>
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)} favs={favs} />
      {mobileOpen && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu"><Menu /></Button>
          <Button variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={toggleCollapse} aria-label={collapsed ? 'Expandir menu (Ctrl+B)' : 'Recolher menu (Ctrl+B)'}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <Breadcrumbs />
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-9 w-full max-w-xs items-center gap-2 rounded-md border border-border bg-background px-3 text-sm text-muted-foreground hover:bg-muted"
          >
            <Search className="size-4" /> <span className="flex-1 text-left">Pesquisar…</span>
            <kbd className="hidden rounded border border-border px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
          </button>
          {me.organization.isDemo && <Badge variant="warn" className="hidden sm:inline-flex">DEMONSTRAÇÃO</Badge>}
          <Button variant="ghost" size="icon" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} aria-label="Alternar tema claro/escuro">
            {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
          </Button>
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2" aria-label="Menu do usuário">
                <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {me.name.split(' ').filter((p) => /^\p{L}/u.test(p)).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                </span>
                <span className="hidden max-w-32 truncate text-sm md:inline">{me.name}</span>
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              <DropdownLabel>
                <div className="font-medium text-foreground">{me.name}</div>
                <div>{me.email}</div>
                <div className="mt-1">{me.organization.name}</div>
              </DropdownLabel>
              <DropdownSeparator />
              <DropdownItem onSelect={() => router.push('/conta/seguranca')}><KeyRound /> Segurança da conta</DropdownItem>
              <DropdownItem onSelect={() => router.push('/conta/seguranca')}><User /> {me.roles.map((r) => r.role.name).join(', ')}</DropdownItem>
              <DropdownSeparator />
              <DropdownItem onSelect={logout} className="text-alert"><LogOut /> Sair</DropdownItem>
            </DropdownContent>
          </Dropdown>
        </header>
        <main id="conteudo" className="flex-1 overflow-y-auto pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:pt-6 md:pb-6 md:pl-6 md:pr-6">{children}</main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
