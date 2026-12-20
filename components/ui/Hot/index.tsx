'use client';

import type { HotProps } from './types';

export default function Hot({ children }: HotProps) {
  return <span className="text-accent-text">{children}</span>;
}
