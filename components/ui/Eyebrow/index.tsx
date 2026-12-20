'use client';

import type { EyebrowProps } from './types';

/** Rótulo pequeno em fonte mono e maiúsculas, o "ALCANCE POR DIA" do desenho. */
export default function Eyebrow({ children }: EyebrowProps) {
  return <span className="text-muted font-mono text-[0.75rem] font-medium tracking-[0.06em] uppercase">{children}</span>;
}
