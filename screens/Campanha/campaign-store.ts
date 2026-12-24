'use client';

// A campanha fica fora do componente: sair da tela não interrompe a sequência. O pedido e os resultados de cada etapa são
// ligados a um registro salvo (/api/campanhas), que dá para reabrir depois de recarregar a página.
import { useSyncExternalStore } from 'react';
import { isRunning, newCampaign, runCampaign, runStep, STEP_IDS, type Campaign, type CampaignRunners, type StepId, type StepState } from '@/lib/campaign/sequence';
import { scriptRequest, strategyRequest } from '@/lib/handoff/planning';
import { createResearch } from '@/lib/research/client';
import type { ResearchView } from '@/lib/research/types';
import { createCampaignRecord, linkCampaignRecord, openCampaignRecord } from '@/lib/saved/client';
import type { CampaignLinks } from '@/lib/saved/types';
import { createStrategy } from '@/lib/strategy/client';
import type { StrategyView } from '@/lib/strategy/types';
import { createScript } from '@/lib/video/client';
import type { VideoView } from '@/lib/video/types';

export type CampaignValues = { pesquisa: ResearchView; estrategia: StrategyView; roteiro: VideoView };

const runners: CampaignRunners<CampaignValues> = {
  pesquisa: (pedido) => createResearch({ pergunta: pedido }),
  // A pesquisa feita (e cobrada) vai junto para a estratégia e o roteiro
  estrategia: (pedido, { pesquisa }) => createStrategy({ intencao: pesquisa.status === 'feito' ? strategyRequest(pedido, pesquisa.value.resumo) : pedido }),
  roteiro: (pedido, { pesquisa }) => createScript({ pedido: pesquisa.status === 'feito' ? scriptRequest(pedido, pesquisa.value.resumo) : pedido })
};

/** O registro salvo da campanha na tela. `revisao` muda a cada gravação, para a lista se atualizar. */
export interface SaveState {
  id: string | null;
  falhou: boolean;
  revisao: number;
}

const NOT_SAVED: SaveState = { id: null, falhou: false, revisao: 0 };

let campaign: Campaign<CampaignValues> | null = null;
let saved: SaveState = NOT_SAVED;
// Fila das gravações da campanha atual: cada ligação espera o registro existir
let record: Promise<string | null> = Promise.resolve(null);
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const notify = () => listeners.forEach((l) => l());

function mark(patch: Partial<SaveState>) {
  saved = { ...saved, ...patch, revisao: saved.revisao + 1 };
  notify();
}

/** Uma etapa andou: mostra e, se ficou pronta, liga o resultado ao registro. */
function set(next: Campaign<CampaignValues>) {
  const before = campaign;
  campaign = next;
  notify();
  const links: CampaignLinks = {};
  for (const id of STEP_IDS) {
    const step = next.steps[id];
    if (step.status === 'feito' && before?.steps[id].status !== 'feito') links[`${id}Id`] = step.value.id;
  }
  if (Object.keys(links).length === 0) return;
  record = record.then(async (id) => {
    if (id) {
      await linkCampaignRecord(id, links).then(
        () => mark({}),
        () => mark({ falhou: true })
      );
    }
    return id;
  });
}

export function useCampaign() {
  return useSyncExternalStore(subscribe, () => campaign, () => null);
}

export function useSaveState() {
  return useSyncExternalStore(subscribe, () => saved, () => NOT_SAVED);
}

export function startCampaign(pedido: string, comPesquisa: boolean) {
  if (campaign && isRunning(campaign)) return;
  campaign = newCampaign<CampaignValues>(pedido, comPesquisa);
  mark({ id: null, falhou: false });
  record = createCampaignRecord(pedido, comPesquisa)
    .then((r) => r.id ?? null)
    .catch(() => null)
    .then((id) => {
      mark({ id, falhou: id === null });
      return id;
    });
  void runCampaign(runners, () => campaign!, set);
}

export function retryStep(id: StepId) {
  // Só com a sequência parada: assim nenhuma etapa roda (e é cobrada) duas vezes
  if (!campaign || isRunning(campaign) || campaign.steps[id].status !== 'erro') return;
  void runStep(id, runners, () => campaign!, set);
}

function stepOf<T>(savedId: string | undefined, value: T | null): StepState<T> {
  if (value) return { status: 'feito', value };
  return {
    status: 'erro',
    message: savedId ? 'Este resultado foi excluído.' : 'Esta etapa não ficou salva na campanha. Confira na tela dela antes de tentar de novo, para não pagar duas vezes.'
  };
}

/** Reabre uma campanha salva, sem gerar nada. Devolve a estratégia dela (vazio quando não há). */
export async function openCampaign(id: string): Promise<string> {
  if (campaign && isRunning(campaign)) return '';
  const { campanha, pesquisa, estrategia, roteiro } = await openCampaignRecord(id);
  if (campaign && isRunning(campaign)) return '';
  campaign = {
    pedido: campanha.pedido,
    steps: {
      pesquisa: campanha.comPesquisa ? stepOf(campanha.pesquisaId, pesquisa) : { status: 'pulado' },
      estrategia: stepOf(campanha.estrategiaId, estrategia),
      roteiro: stepOf(campanha.roteiroId, roteiro)
    }
  };
  record = Promise.resolve(id);
  mark({ id, falhou: false });
  return estrategia?.id ?? '';
}

/** A campanha na tela foi excluída: sai da tela junto. */
export function forgetCampaign(id: string) {
  if (saved.id !== id || (campaign && isRunning(campaign))) return;
  campaign = null;
  record = Promise.resolve(null);
  mark({ id: null, falhou: false });
}
