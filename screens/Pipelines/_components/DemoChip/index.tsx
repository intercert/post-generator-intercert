'use client';

import { CHIP } from '@/styles/agencia';
import { cn } from '@/lib/utils';

export default function DemoChip() {
  return <span className={cn(CHIP, 'border border-dashed border-line-strong text-muted')}>Exemplo</span>;
}
