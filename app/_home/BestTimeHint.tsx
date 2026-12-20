'use client';

import { useAccountData } from '@/app/_conta/use-account-data';
import type { AudienceResponse } from '@/lib/account-view';
import { suggestedTimeText } from './caption-view';

/**
 * "Melhor horário sugerido: quinta-feira às 19h", do mesmo mapa de calor do Público. Só a leitura real, mesmo no modo de
 * exemplo: a dica aparece ao lado do botão de agendar, onde um horário inventado viraria decisão.
 */
export default function BestTimeHint() {
  const { state } = useAccountData<AudienceResponse>('/api/conta/publico');
  if (state.status !== 'ok') return null;
  const peak = state.data.mapa?.peak;
  if (!peak) return <>Ainda sem horário sugerido: o painel precisa ler o público do Instagram.</>;
  // A faixa do mapa de calor tem 3 horas: "18h" é das 18h às 21h
  const start = Number(peak.band.replace('h', ''));
  return <>Melhor horário sugerido: {suggestedTimeText(peak.dayName, peak.band, `${(start + 3) % 24}h`)}.</>;
}
