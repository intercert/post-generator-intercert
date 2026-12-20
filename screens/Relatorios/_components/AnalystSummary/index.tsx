'use client';

import { useAccountData } from '@/hooks/use-account-data';
import Eyebrow from '@/components/ui/Eyebrow';
import type { AnalysisResponse } from '@/lib/agents/analyst-types';
import { analysisWindowUrl } from '@/lib/agents/analyst-client';
import type { AnalystSummaryProps } from './types';

/**
 * O "Resumo do Analista" no topo do relatório (também na impressão): só aparece quando há uma análise EXATAMENTE do período
 * do relatório (mesmo primeiro e último dia). Nada de análise, erro ou carregando: não mostra nada e o relatório segue igual.
 */
export default function AnalystSummary({ inicio, fim }: AnalystSummaryProps) {
  const { state } = useAccountData<AnalysisResponse>(analysisWindowUrl(inicio, fim));
  if (state.status !== 'ok' || !state.data.analise) return null;
  const { resumo, parcial } = state.data.analise;
  return (
    <section
      className="grid gap-1.5 rounded-xl border border-line border-l-[3px] border-l-brand bg-surface px-[18px] py-3.5 print:break-inside-avoid print:border-[#cfcfcf] print:border-l-[#1d4ed8] print:bg-white print:text-[#111]"
      aria-label="Resumo do Analista"
    >
      <Eyebrow>Resumo do Analista{parcial ? ' · análise parcial' : ''}</Eyebrow>
      <p className="max-w-[78ch] leading-[1.55]">{resumo}</p>
    </section>
  );
}
