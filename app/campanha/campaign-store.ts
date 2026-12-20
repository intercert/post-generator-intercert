'use client';

// A campanha fica fora do componente: sair da tela não interrompe a sequência nem perde o resumo. Recarregar a página
// limpa o resumo (os resultados já estão salvos pelas rotas de cada etapa).
import { useSyncExternalStore } from 'react';
import { isRunning, newCampaign, runCampaign, runStep, type Campaign, type CampaignRunners, type StepId } from '@/lib/campaign/sequence';
import { createResearch } from '@/lib/research/client';
import type { ResearchView } from '@/lib/research/types';
import { createStrategy } from '@/lib/strategy/client';
import type { StrategyView } from '@/lib/strategy/types';
import { createScript } from '@/lib/video/client';
import type { VideoView } from '@/lib/video/types';

export type CampaignValues = { pesquisa: ResearchView; estrategia: StrategyView; roteiro: VideoView };

const runners: CampaignRunners<CampaignValues> = {
  pesquisa: (pedido) => createResearch({ pergunta: pedido }),
  estrategia: (pedido) => createStrategy({ intencao: pedido }),
  roteiro: (pedido) => createScript({ pedido })
};

let campaign: Campaign<CampaignValues> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function set(next: Campaign<CampaignValues>) {
  campaign = next;
  listeners.forEach((l) => l());
}

export function useCampaign() {
  return useSyncExternalStore(subscribe, () => campaign, () => null);
}

export function startCampaign(pedido: string, comPesquisa: boolean) {
  if (campaign && isRunning(campaign)) return;
  set(newCampaign<CampaignValues>(pedido, comPesquisa));
  void runCampaign(runners, () => campaign!, set);
}

export function retryStep(id: StepId) {
  // Só com a sequência parada: assim nenhuma etapa roda (e é cobrada) duas vezes
  if (!campaign || isRunning(campaign) || campaign.steps[id].status !== 'erro') return;
  void runStep(id, runners, () => campaign!, set);
}
