'use client';

// As versões geradas ficam aqui, fora do componente: trocar de camada não joga fora o que já foi pago. Cada arte pronta é
// salva no banco (/api/artes) e volta ao reabrir. A geração é a mesma da tela de criar post, que respeita o teto de gasto no servidor.
import { useSyncExternalStore } from 'react';
import { ImageFailedError, requestPost, toGeneratedPost, type PostRequest, type PostResponse } from '@/lib/generate/screen-request';
import { artImageUrl, chooseArt, deleteArts, listArts, saveArt } from '@/lib/saved/client';
import { ArtFailure, layerArtRequest, runVersions, type VersionCount, type VersionResult } from '@/lib/strategy/art-versions';
import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';

export interface ArtVersion {
  titulo: string;
  legenda: string;
  imageUrl: string;
  fileName: string;
  aviso: string;
  blob?: Blob;
  /** Id no banco, quando ficou salva; `versao` é a letra (0 = A). */
  id?: string;
  versao?: number;
  naoSalva?: boolean;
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
  if (!state) return;
  set(key, { ...state, chosen: index });
  const version = state.versions[index];
  // Se não gravar, só a marca de escolhida se perde ao recarregar
  if (version?.status === 'ok' && version.value.id) void chooseArt(version.value.id).catch(() => {});
}

/** Traz as artes salvas da camada, se nada foi gerado nesta visita. */
export async function loadArts(estrategiaId: string, position: number): Promise<void> {
  const key = artKey(estrategiaId, position);
  if (states.has(key)) return;
  const arts = await listArts(estrategiaId, position);
  if (states.has(key) || arts.length === 0) return;
  const chosen = arts.findIndex((a) => a.escolhida);
  set(key, {
    running: false,
    total: arts.length,
    chosen: chosen < 0 ? null : chosen,
    versions: arts.map((a) => ({
      status: 'ok' as const,
      value: { id: a.id, versao: a.versao, titulo: a.titulo, legenda: a.legenda, aviso: a.aviso, fileName: a.fileName, imageUrl: artImageUrl(a.id) }
    }))
  });
}

/** Apaga as artes da camada (do banco e da tela). */
export async function removeArts(estrategiaId: string, position: number): Promise<void> {
  await deleteArts(estrategiaId, position);
  states.delete(artKey(estrategiaId, position));
  listeners.forEach((l) => l());
}

/** Salva a arte pronta. A falha não derruba a geração: a versão fica na tela, marcada como não salva. */
async function keep(art: ArtVersion, estrategiaId: string, position: number, versao: number, substituir: boolean): Promise<ArtVersion> {
  const form = new FormData();
  const fields = { estrategiaId, camada: String(position), versao: String(versao), titulo: art.titulo, legenda: art.legenda, aviso: art.aviso, fileName: art.fileName };
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  if (substituir) form.append('substituir', '1');
  try {
    form.append('image', art.blob!, art.fileName);
    const { id } = await saveArt(form);
    return { ...art, versao, id, naoSalva: !id };
  } catch {
    return { ...art, versao, naoSalva: true };
  }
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
      aviso: post.modoAviso,
      blob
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
  // A primeira versão salva desta geração apaga as da geração anterior
  let replaced = false;
  await runVersions(
    count,
    async (i) => {
      const art = await keep(await generateOne(layerArtRequest(estrategia, layer, i, count), settings, i), estrategia.id, position, i, !replaced);
      replaced ||= !!art.id;
      return art;
    },
    (result) => {
      const chosen = states.get(key)?.chosen ?? null;
      state = { ...state, chosen, versions: [...state.versions, result] };
      set(key, state);
    }
  );
  set(key, { ...state, chosen: states.get(key)?.chosen ?? null, running: false });
}
