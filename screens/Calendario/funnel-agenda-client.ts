// A agenda do funil no Calendário: pedidos às rotas e a pequena loja que leva os itens do mês até a marca de cada dia da grade.
// GET /api/agentes/funil/agenda?mes=YYYY-MM&hoje=YYYY-MM-DD → { itens, semInicio }; PUT /api/agentes/funil/[id]/inicio { inicio }.
import { useSyncExternalStore } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { Agenda, AgendaItem } from '@/lib/agents/funnel-agenda';

export type { Agenda, AgendaItem };

export const fetchAgenda = (mes: string, hoje: string, signal?: AbortSignal) =>
  apiJson<Agenda>(`/api/agentes/funil/agenda?mes=${encodeURIComponent(mes)}&hoje=${encodeURIComponent(hoje)}`, { cache: 'no-store', signal });

/** Define (ou limpa, com nulo) o dia em que o funil começa. */
export const putFunnelStart = (id: string, inicio: string | null) => apiJson<unknown>(`/api/agentes/funil/${encodeURIComponent(id)}/inicio`, jsonRequest('PUT', { inicio }));

// ---------------------------------------------------------------- loja dos itens do mês (para a marca no dia)

type ByDate = ReadonlyMap<string, readonly AgendaItem[]>;
const EMPTY: ByDate = new Map();
let current: ByDate = EMPTY;
const listeners = new Set<() => void>();

/** Troca os itens que a grade mostra (a lista vazia limpa as marcas). */
export function publishAgendaItems(itens: readonly AgendaItem[]) {
  if (itens.length === 0 && current === EMPTY) return;
  const map = new Map<string, AgendaItem[]>();
  for (const item of itens) map.set(item.date, [...(map.get(item.date) ?? []), item]);
  current = itens.length === 0 ? EMPTY : map;
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Os itens de funil de um dia da grade (vazio no servidor e antes de a agenda carregar). */
export function useAgendaOn(date: string): readonly AgendaItem[] {
  const byDate = useSyncExternalStore(subscribe, () => current, () => EMPTY);
  return byDate.get(date) ?? NONE;
}
const NONE: readonly AgendaItem[] = [];
