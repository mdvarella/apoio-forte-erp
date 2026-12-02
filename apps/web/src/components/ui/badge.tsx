import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const badge = cva('inline-flex items-center rounded px-2 py-0.5 text-xs font-medium', {
  variants: {
    variant: {
      default: 'bg-muted text-foreground',
      ok: 'bg-ok/15 text-green-800 dark:text-green-300',
      alert: 'bg-alert/15 text-red-800 dark:text-red-300',
      warn: 'bg-industrial/20 text-amber-900 dark:text-industrial',
      info: 'bg-primary/15 text-primary dark:text-blue-200',
    },
  },
  defaultVariants: { variant: 'default' },
});

export const Badge = ({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) => (
  <span className={cn(badge({ variant }), className)} {...p} />
);
