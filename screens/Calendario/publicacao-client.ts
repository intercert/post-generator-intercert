// Pedidos do Calendário às rotas /api/agentes/publicacao. Sem estado de tela: só falar com o servidor.
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { EntryStatus, Slot } from '@/lib/calendar';
import type { PlanBlock, PlanView } from '@/lib/agents/publication-manager';
import { pendingSchedule, type PendingSchedule } from '@/lib/calendar-warnings';
import type { PublicationView } from '@/lib/publishing/types';

export interface PlanLookup {
  plano: PlanView | null;
  bloqueio: PlanBlock | null;
}

export function fetchPlan(date: string, slot: number, signal?: AbortSignal): Promise<PlanLookup> {
  return apiJson<PlanLookup>(`/api/agentes/publicacao?date=${encodeURIComponent(date)}&slot=${slot}`, { cache: 'no-store', signal });
}

/** Pede o plano. Só cria a tarefa na caixa de Aprovações: nada é agendado nem publicado. */
export async function requestPlan(date: string, slot: number): Promise<PlanView> {
  const { plano } = await apiJson<{ plano: PlanView }>('/api/agentes/publicacao', jsonRequest('POST', { date, slot }));
  return plano;
}

/** Publicação a caminho para o post do dia (agendada ou sendo publicada), para avisar antes de apagar ou trocar. */
export async function lookupSchedule(date: string, slot: Slot, status?: EntryStatus): Promise<PendingSchedule | null> {
  const publication = await apiJson<{ publication: PublicationView | null }>(`/api/publications?date=${date}&slot=${slot}`, { cache: 'no-store' }).then(
    (data) => data.publication,
    () => undefined
  );
  return pendingSchedule(publication, status);
}
