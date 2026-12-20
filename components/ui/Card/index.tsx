'use client';

import { cn } from '@/lib/utils';
import { CARD } from '@/styles/cartao';
import type { CardProps } from './types';

/** Cartão do painel (bento). */
export default function Card({ children, className = '', label }: CardProps) {
  return (
    <article className={cn(CARD, className)} aria-label={label}>
      {children}
    </article>
  );
}
