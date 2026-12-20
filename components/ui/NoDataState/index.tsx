'use client';

import Link from 'next/link';
import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import { useDemoMode } from '@/hooks/use-demo';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/styles/geral';
import type { NoDataStateProps } from './types';

/** Estado vazio de uma tela de números: sem exemplo e sem coleta ainda. */
export default function NoDataState({ title = 'Ainda não temos os números desta conta', example = true, children }: NoDataStateProps) {
  const { setDemo } = useDemoMode();
  return (
    <div className="flex flex-col items-start gap-2.5 max-w-[600px] p-8 border border-line rounded-(--radius-card) bg-surface">
      <span className="grid place-items-center size-11 mb-1.5 border border-line rounded-full bg-surface-high text-accent-text" aria-hidden="true">
        {ICON_SPARKLE}
      </span>
      <h2 className="font-display text-[1.375rem] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="text-muted text-[0.9375rem]">{children ?? 'A primeira leitura do Instagram libera os gráficos e as recomendações de horário. Ela chega com a coleta da conta.'}</p>
      <div className="flex flex-wrap gap-2 mt-2 in-[.rp-doc]:print:hidden!">
        {example && (
          <button type="button" className={BTN_PRIMARY_FULL} onClick={() => setDemo(true)}>
            Ver um exemplo
          </button>
        )}
        <Link className={BTN_QUIET_FULL} href="/instagram">
          Conferir a conexão
        </Link>
      </div>
    </div>
  );
}
