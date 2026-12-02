'use client';
import { useQuery } from '@tanstack/react-query';
import * as React from 'react';
import type { PermissionCode } from '@af/shared';
import { api } from './api';
import type { Me } from './types';

const SessionContext = React.createContext<Me | null>(null);

export function useMe(enabled = true) {
  return useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me'), enabled, retry: false, staleTime: 60_000 });
}

export function SessionProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  return <SessionContext.Provider value={me}>{children}</SessionContext.Provider>;
}

export function useSession(): Me {
  const me = React.useContext(SessionContext);
  if (!me) throw new Error('useSession fora do SessionProvider');
  return me;
}

/** Controle visual. A autorização efetiva é sempre feita pela API. */
export function useCan(): (p?: PermissionCode) => boolean {
  const me = useSession();
  return React.useCallback((p?: PermissionCode) => !p || me.permissions.includes(p), [me.permissions]);
}
