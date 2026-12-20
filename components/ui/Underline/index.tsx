'use client';

import type { UnderlineProps } from './types';

export default function Underline({ children }: UnderlineProps) {
  return <span className="underline decoration-[color-mix(in_srgb,var(--brand)_45%,transparent)] decoration-2 underline-offset-[6px]">{children}</span>;
}
