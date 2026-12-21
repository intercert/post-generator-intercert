'use client';

// Os pipelines abertos ficam aqui, fora dos componentes: a arte que termina de ser gerada depois de o dono trocar de tela
// não se perde. Os de exemplo vivem só na memória (ao recarregar, voltam ao começo); os de verdade vêm das rotas.
import { useSyncExternalStore } from 'react';
import type { PipelinePatch, PipelineView } from '@/lib/pipeline/types';
import { applyPatch, demoPipelines, isDemoId } from '@/lib/pipeline-screen';
import { analyzePipeline, deletePipeline, getPipeline, updatePipeline } from '@/lib/pipeline/client';

const demos = demoPipelines();
export const DEMO_IDS = demos.map((p) => p.id);

const cache = new Map<string, PipelineView>(demos.map((p) => [p.id, p]));
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function put(pipeline: PipelineView) {
  cache.set(pipeline.id, pipeline);
  listeners.forEach((l) => l());
}

export function usePipeline(id: string): PipelineView | undefined {
  return useSyncExternalStore(subscribe, () => cache.get(id), () => undefined);
}

export async function loadPipeline(id: string): Promise<void> {
  if (!isDemoId(id)) put(await getPipeline(id));
  else if (!cache.has(id)) throw new Error('Esse exemplo não existe.');
}

export async function patchPipeline(id: string, patch: PipelinePatch): Promise<void> {
  if (!isDemoId(id)) return put(await updatePipeline(id, patch));
  const current = cache.get(id);
  if (current) put(applyPatch(current, patch, new Date().toISOString()));
}

/** Exclui um pipeline de verdade (os de exemplo não têm o que excluir) e o tira da memória da tela. */
export async function removePipeline(id: string): Promise<void> {
  if (isDemoId(id)) return;
  await deletePipeline(id);
  cache.delete(id);
  listeners.forEach((l) => l());
}

export async function analyze(id: string): Promise<void> {
  const current = cache.get(id);
  if (isDemoId(id)) {
    if (!current) return;
    const geradaEm = new Date().toISOString();
    const vazia = { situacao: 'poucos-dados' as const, percebido: 'Ainda não há publicação nem resultados informados, então não dá para concluir nada.', sugestao: null };
    put({ ...current, analise: { ...(current.analise ?? vazia), geradaEm } });
    return;
  }
  const next = await analyzePipeline(id);
  // A resposta da análise pode vir sem a imagem: a que já está na tela continua
  put({ ...next, imagem: { ...next.imagem, imagem: next.imagem.imagem ?? cache.get(id)?.imagem.imagem ?? null } });
}
