'use client';

import { btn } from '@/styles/conta';
import type { ErrorStateProps } from './types';

/** A leitura falhou: mostra o motivo e deixa tentar de novo. */
export default function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-start gap-2.5 max-w-[600px] p-8 border border-line rounded-(--radius-card) bg-surface" role="alert">
      <h2 className="font-display text-[1.375rem] font-semibold tracking-[-0.02em]">Não foi possível ler os números da conta</h2>
      <p className="text-muted text-[0.9375rem]">{message}</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button type="button" className={btn('primary')} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
