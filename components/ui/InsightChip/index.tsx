'use client';

import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import type { InsightChipProps } from './types';

/** Chip com a dica de IA ("Picos às terças e quintas às 19h"). Aqui é texto fixo do exemplo. */
export default function InsightChip({ children }: InsightChipProps) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 border border-line rounded-full bg-surface-high text-ink text-[0.75rem] font-medium [&_svg]:size-[13px] [&_svg]:text-accent-text">
      {ICON_SPARKLE}
      {children}
    </span>
  );
}
