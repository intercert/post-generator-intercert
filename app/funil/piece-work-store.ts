'use client';

// O andamento das peças do funil, repartido entre os cartões: cada cartão pede a sua peça e os pedidos do mesmo instante
// viram uma só chamada. As ações do dono chamam as rotas que já existem (enviar, executar, aprovar); a arte é do ArtAction.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { MAX_WORK_PIECES, type PieceWork } from '@/lib/agents/funnel-art';
import { runOrder } from '@/app/pedidos/orders-client';
import { sendPieces } from './funnel-client';

export interface PieceEntry {
  work: PieceWork | null;
  /** A última leitura falhou. */
  error: string | null;
}

const entries = new Map<string, PieceEntry>();
const listeners = new Set<() => void>();
/** Pedidos que este navegador está executando agora. */
const running = new Set<string>();
const funnelListeners = new Set<(funnelId: string) => void>();

let queue = new Set<string>();
let flushing: Promise<void> | null = null;

const emit = () => listeners.forEach((l) => l());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const fetchWork = (ids: string[]) => apiJson<{ pecas: PieceWork[] }>(`/api/agentes/funil/pecas?ids=${ids.map(encodeURIComponent).join(',')}`, { cache: 'no-store' }).then((r) => r.pecas);

async function flush() {
  const ids = [...queue];
  queue = new Set();
  flushing = null;
  for (let i = 0; i < ids.length; i += MAX_WORK_PIECES) {
    const batch = ids.slice(i, i + MAX_WORK_PIECES);
    try {
      const pieces = await fetchWork(batch);
      for (const id of batch) entries.set(id, { work: pieces.find((p) => p.pecaId === id) ?? null, error: null });
    } catch (e) {
      const error = e instanceof Error ? e.message : 'Não foi possível ler o andamento da peça.';
      for (const id of batch) entries.set(id, { work: entries.get(id)?.work ?? null, error });
    }
    emit();
  }
}

/** Relê uma peça (junta com as outras pedidas no mesmo instante). */
export function refreshPiece(pieceId: string): Promise<void> {
  queue.add(pieceId);
  flushing ??= Promise.resolve().then(flush);
  return flushing;
}

/** A tela do funil se atualiza quando um cartão envia a própria peça. Devolve como parar de ouvir. */
export function onFunnelChanged(listener: (funnelId: string) => void): () => void {
  funnelListeners.add(listener);
  return () => void funnelListeners.delete(listener);
}

/** Envia só esta peça à agência (o funil precisa estar aprovado; a rota confere). */
export async function sendOnePiece(pieceId: string): Promise<void> {
  const [work] = await fetchWork([pieceId]);
  if (!work) throw new Error('Peça não encontrada. Atualize a tela.');
  try {
    await sendPieces(work.funilId, { pecaIds: [pieceId] });
  } finally {
    // Mesmo com erro a peça pode ter ido (outra aba, resposta cortada): a tela confere no servidor
    await refreshPiece(pieceId);
    funnelListeners.forEach((l) => l(work.funilId));
  }
}

const refreshRequest = (requestId: string) => Promise.all([...entries].filter(([, e]) => e.work?.requestId === requestId).map(([id]) => refreshPiece(id)));

/** Manda o pedido rodar (o Redator escreve todas as peças dele). Só por clique do dono. */
export async function runPieceOrder(requestId: string, refazer: boolean): Promise<void> {
  running.add(requestId);
  emit();
  try {
    const { execucao } = await runOrder(requestId, refazer);
    // Parou no meio (teto de gasto, por exemplo): o dono precisa saber por quê
    if (execucao.interrompida) throw new Error(execucao.interrompida);
  } finally {
    running.delete(requestId);
    emit();
    await refreshRequest(requestId);
  }
}

export async function approveText(pieceId: string, taskId: string): Promise<void> {
  try {
    await apiJson(`/api/agentes/aprovacoes/${encodeURIComponent(`tarefa:${taskId}`)}`, jsonRequest('POST', { acao: 'aprovar' }));
  } finally {
    await refreshPiece(pieceId);
  }
}

const POLL_MS = 4000;

/** O que já foi lido de uma peça, sem pedir nada (a pílula do cartão; quem lê é `usePieceWork`). */
export function usePieceEntry(pieceId: string): PieceEntry | undefined {
  return useSyncExternalStore(subscribe, () => entries.get(pieceId), () => undefined);
}

/** O andamento de uma peça enviada; `requestId` nulo (não enviada) não lê nada. */
export function usePieceWork(pieceId: string, requestId: string | null): PieceEntry & { executing: boolean; reload: () => void } {
  const entry = usePieceEntry(pieceId);
  const executing = useSyncExternalStore(subscribe, () => requestId !== null && running.has(requestId), () => false);

  useEffect(() => {
    if (requestId) void refreshPiece(pieceId);
  }, [pieceId, requestId]);

  const writing = executing || entry?.work?.post?.estado === 'em_andamento';
  useEffect(() => {
    if (!requestId || !writing) return;
    const timer = setInterval(() => void refreshPiece(pieceId), POLL_MS);
    return () => clearInterval(timer);
  }, [pieceId, requestId, writing]);

  const reload = useCallback(() => void refreshPiece(pieceId), [pieceId]);
  // Uma leitura de antes do envio (sem pedido) não vale para a peça já enviada
  const work = requestId && entry?.work?.requestId === requestId ? entry.work : null;
  return { work, error: requestId ? (entry?.error ?? null) : null, executing, reload };
}
