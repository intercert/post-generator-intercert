'use client';

import { cn } from '@/lib/utils';
import { CARD } from '@/styles/cartao';
import type { SkeletonCardProps } from './types';

/** Linha do esqueleto de carregamento (a primeira é o título, a segunda o número, a terceira o gráfico). */
const SKELETON_LINE = 'block h-4 rounded-lg bg-surface-variant motion-safe:animate-[pn-pulse_1.4s_ease-in-out_infinite]';

/** Esqueleto de carregamento, na forma do que vem depois. */
export default function SkeletonCard({ className = '' }: SkeletonCardProps) {
  return (
    <div className={cn(CARD, 'gap-3', className)} aria-hidden="true">
      <i className={cn(SKELETON_LINE, 'w-2/5')} />
      <i className={cn(SKELETON_LINE, 'w-[24%] h-7')} />
      <i className={cn(SKELETON_LINE, 'w-full h-24')} />
    </div>
  );
}
