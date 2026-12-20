'use client';

import type { SentenceProps } from './types';

/** Frase de abertura de cada tela: o que importa em uma linha, com trechos em destaque. */
export default function Sentence({ children }: SentenceProps) {
  return <h2 className="max-w-[56rem] font-display text-[length:clamp(1.75rem,1rem_+_2.4vw,2.5rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-balance [.st-head>&]:flex-1">{children}</h2>;
}
