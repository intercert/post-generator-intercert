'use client';

// As versões geradas ficam aqui, fora do componente: trocar de camada não joga fora o que já foi pago. Nada vai para o banco
// (ao recarregar a página, somem). A geração é a mesma da tela de criar post, que respeita o teto de gasto no servidor.
import { useSyncExternalStore } from 'react';
import { ImageFailedError, requestPost, toGeneratedPost, type PostRequest, type PostResponse } from '@/app/_home/generate-request';
import { ArtFailure, layerArtRequest, runVersions, type VersionCount, type VersionResult } from '@/lib/strategy/art-versions';
import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';

export interface ArtVersion {
  titulo: string;
  legenda: string;
  imageUrl: string;
  fileName: string;
  aviso: string;
}

export interface ArtState {
  running: boolean;
  total: number;
  versions: VersionResult<ArtVersion>[];
  chosen: number | null;
}

export type ArtSettings = Pick<PostRequest, 'provider' | 'format' | 'artMode' | 'brand'>;

const states = new Map<string, ArtState>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function set(key: string, state: ArtState) {
  states.set(key, state);
  listeners.forEach((l) => l());
}

export const artKey = (estrategiaId: string, position: number) => `${estrategiaId}:${position}`;

export function useArtState(key: string): ArtState | undefined {
  return useSyncExternalStore(subscribe, () => states.get(key), () => undefined);
}

export function chooseVersion(key: string, index: number) {
  const state = states.get(key);
  if (state) set(key, { ...state, chosen: index });
}

export async function generateOne(request: ReturnType<typeof layerArtRequest>, settings: ArtSettings, index: number): Promise<ArtVersion> {
  let text: PostResponse = null;
  try {
    const { data, blob } = await requestPost({ ...request, ...settings, entry: undefined }, new AbortController().signal, (d) => {
      text = d;
    });
    const post = toGeneratedPost(data, settings.format, URL.createObjectURL(blob), Date.now());
    return {
      titulo: post.titulo,
      legenda: String(data.legenda ?? ''),
      imageUrl: post.imageUrl,
      fileName: post.fileName.replace('.png', `-v${index + 1}.png`),
      aviso: post.modoAviso
    };
  } catch (error) {
    // A imagem (ou a montagem da arte) falhou depois do texto pronto: a legenda não se perde
    if (error instanceof ImageFailedError) throw new ArtFailure(error.message, error.texto.legenda);
    if (text && error instanceof Error) throw new ArtFailure(error.message, String(text.legenda ?? ''));
    throw error;
  }
}

/** Gera as versões da camada, substituindo as anteriores. Só por clique do dono. */
export async function generateVersions(estrategia: StrategyView, layer: StrategyLayer, position: number, count: VersionCount, settings: ArtSettings): Promise<void> {
  const key = artKey(estrategia.id, position);
  const previous = states.get(key);
  if (previous?.running) return;
  previous?.versions.forEach((v) => v.status === 'ok' && URL.revokeObjectURL(v.value.imageUrl));

  let state: ArtState = { running: true, total: count, versions: [], chosen: null };
  set(key, state);
  await runVersions(
    count,
    (i) => generateOne(layerArtRequest(estrategia, layer, i, count), settings, i),
    (result) => {
      const chosen = states.get(key)?.chosen ?? null;
      state = { ...state, chosen, versions: [...state.versions, result] };
      set(key, state);
    }
  );
  set(key, { ...state, chosen: states.get(key)?.chosen ?? null, running: false });
}
