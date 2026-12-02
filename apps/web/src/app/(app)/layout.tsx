'use client';
import { Loader2 } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { AppShell } from '@/components/app-shell';
import { ApiError } from '@/lib/api';
import { SessionProvider, useMe } from '@/lib/session';

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();

  React.useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [me.error, pathname, router]);

  if (me.isLoading || (me.error instanceof ApiError && me.error.status === 401)) {
    return <div className="grid h-screen place-items-center"><Loader2 className="size-6 animate-spin text-primary" aria-label="Carregando" /></div>;
  }
  if (me.error || !me.data) {
    return (
      <div className="grid h-screen place-items-center p-6 text-center">
        <div><p className="font-semibold">Não foi possível carregar sua sessão.</p><p className="text-sm text-muted-foreground">Verifique se a API está em execução.</p></div>
      </div>
    );
  }
  return <SessionProvider me={me.data}><AppShell>{children}</AppShell></SessionProvider>;
}
