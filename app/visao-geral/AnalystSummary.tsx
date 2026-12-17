'use client';

import { useAccountData } from '@/app/_conta/use-account-data';
import { Eyebrow } from '@/components/painel/ui';
import type { AnalysisResponse } from '@/lib/agents/analyst-types';
import { analysisWindowUrl } from './analyst-client';
import './analista.css';

/**
 * O "Resumo do Analista" no topo do relatório (também na impressão): só aparece quando há uma análise EXATAMENTE do período
 * do relatório (mesmo primeiro e último dia). Nada de análise, erro ou carregando: não mostra nada e o relatório segue igual.
 */
export default function AnalystSummary({ inicio, fim }: { inicio: string; fim: string }) {
  const { state } = useAccountData<AnalysisResponse>(analysisWindowUrl(inicio, fim));
  if (state.status !== 'ok' || !state.data.analise) return null;
  const { resumo, parcial } = state.data.analise;
  return (
    <section className="an-report" aria-label="Resumo do Analista">
      <Eyebrow>Resumo do Analista{parcial ? ' · análise parcial' : ''}</Eyebrow>
      <p>{resumo}</p>
    </section>
  );
}
