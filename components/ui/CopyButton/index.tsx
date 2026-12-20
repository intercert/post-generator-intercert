'use client';

import { useEffect, useRef, useState } from 'react';
import { btn } from '@/styles/agencia';
import type { CopyButtonProps } from './types';

/** Copia um texto e diz na própria etiqueta se deu certo. */
export default function CopyButton({ text, label }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'ok' | 'erro'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState('ok');
    } catch {
      setState('erro');
    }
    timer.current = setTimeout(() => setState('idle'), 2500);
  }

  return (
    <button type="button" className={btn('quiet', 'sm')} aria-label={state === 'idle' ? `Copiar ${label}` : undefined} onClick={() => void copy()}>
      <span aria-live="polite">{state === 'ok' ? 'Copiado' : state === 'erro' ? 'Não foi possível copiar' : 'Copiar'}</span>
    </button>
  );
}
