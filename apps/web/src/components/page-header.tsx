'use client';
import { Star } from 'lucide-react';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { useFavorites } from './app-shell';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, favorite = true }: { title: string; description?: string; actions?: React.ReactNode; favorite?: boolean }) {
  const pathname = usePathname();
  const { favs, toggle } = useFavorites();
  const isFav = favs.includes(pathname);
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {favorite && (
            <button
              type="button"
              onClick={() => toggle(pathname)}
              aria-pressed={isFav}
              aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              className="rounded p-1 hover:bg-muted"
            >
              <Star className={cn('size-4', isFav ? 'fill-industrial text-industrial' : 'text-muted-foreground')} />
            </button>
          )}
        </div>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ active }: { active: boolean }) {
  return <span className={cn('inline-flex rounded px-2 py-0.5 text-xs font-medium', active ? 'bg-ok/15 text-green-800 dark:text-green-300' : 'bg-muted text-muted-foreground')}>{active ? 'Ativo' : 'Inativo'}</span>;
}
