'use client';
import * as M from '@radix-ui/react-dropdown-menu';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Dropdown = M.Root;
export const DropdownTrigger = M.Trigger;
export function DropdownContent({ className, ...p }: M.DropdownMenuContentProps) {
  return (
    <M.Portal>
      <M.Content sideOffset={6} align="end" className={cn('z-50 min-w-48 rounded-md border border-border bg-surface p-1 shadow-lg', className)} {...p} />
    </M.Portal>
  );
}
export function DropdownItem({ className, ...p }: M.DropdownMenuItemProps) {
  return <M.Item className={cn('flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-muted [&_svg]:size-4', className)} {...p} />;
}
export const DropdownSeparator = () => <M.Separator className="my-1 h-px bg-border" />;
export const DropdownLabel = ({ className, ...p }: M.DropdownMenuLabelProps) => <M.Label className={cn('px-2 py-1.5 text-xs text-muted-foreground', className)} {...p} />;
