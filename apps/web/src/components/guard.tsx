'use client';
import { ShieldAlert } from 'lucide-react';
import type { PermissionCode } from '@af/shared';
import { useCan } from '@/lib/session';

export function RequirePermission({ permission, children }: { permission: PermissionCode; children: React.ReactNode }) {
  const can = useCan();
  if (!can(permission)) {
    return (
      <div className="grid place-items-center rounded-lg border border-dashed border-border p-12 text-center">
        <ShieldAlert className="mb-2 size-8 text-muted-foreground" />
        <p className="font-medium">Acesso não autorizado</p>
        <p className="text-sm text-muted-foreground">Seu perfil não possui permissão para esta tela. Solicite acesso ao administrador.</p>
      </div>
    );
  }
  return <>{children}</>;
}
