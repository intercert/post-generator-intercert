'use client';

import { cn } from '@/lib/utils';
import { BTN_QUIET_FULL } from '@/styles/geral';
import type { DemoBannerProps } from './types';

/**
 * Faixa dos dados de exemplo: cor de alerta, borda cheia e presa no topo enquanto a tela rola, para nenhum número
 * inventado passar por real (nem numa captura de tela). Sai também na impressão.
 */
export default function DemoBanner({ children, actionLabel, onAction }: DemoBannerProps) {
  return (
    <div className="sticky top-2 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-2 border-warn rounded-[14px] bg-warn-wash text-ink text-[0.9375rem] shadow-(--shadow-float) print:static print:shadow-none" role="note">
      <span className="rounded-full border border-warn px-3 py-1 text-warn-text font-mono text-[0.75rem] font-semibold tracking-[0.06em] uppercase">Exemplo</span>
      <span className="flex-[1_1_16rem]">{children}</span>
      {actionLabel && (
        <button type="button" className={cn(BTN_QUIET_FULL, 'ml-auto [@media(max-width:639px)]:min-h-11 print:hidden!')} onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
