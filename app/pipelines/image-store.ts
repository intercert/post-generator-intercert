'use client';

// A geração da arte do passo 1: o mesmo caminho da Estratégia (art-store.ts), que respeita o teto de gasto no servidor.
// O estado fica fora do componente para trocar de tela não jogar fora o que já foi pago.
import { useSyncExternalStore } from 'react';
import { generateOne, type ArtSettings } from '@/app/estrategia/art-store';
import { splitPrompt } from '@/lib/pipeline-screen';
import { patchPipeline } from './store';

export interface ImageState {
  running: boolean;
  error: string | null;
  /** Arte pronta que não pôde ser salva: fica na tela para tentar de novo, sem pagar outra. */
  unsaved: string | null;
}

const states = new Map<string, ImageState>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function set(id: string, state: ImageState) {
  states.set(id, state);
  listeners.forEach((l) => l());
}

export function useImageState(id: string): ImageState | undefined {
  return useSyncExternalStore(subscribe, () => states.get(id), () => undefined);
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Não foi possível gerar a imagem.');

/** A arte vira JPEG em data URL, bem menor que o PNG para gravar no banco. */
async function toJpegDataUrl(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('O navegador não conseguiu preparar a imagem.');
  context.drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.9);
}

export async function saveImage(id: string, imagem: string): Promise<void> {
  set(id, { running: true, error: null, unsaved: imagem });
  try {
    await patchPipeline(id, { imagem: { imagem } });
    set(id, { running: false, error: null, unsaved: null });
  } catch (error) {
    set(id, { running: false, error: `A imagem foi gerada, mas não foi salva. ${messageOf(error)}`, unsaved: imagem });
  }
}

/** Salva o prompt e gera a arte. Só por clique do dono. */
export async function generateImage(id: string, prompt: string, titulo: string, settings: ArtSettings): Promise<void> {
  if (states.get(id)?.running) return;
  set(id, { running: true, error: null, unsaved: null });
  try {
    await patchPipeline(id, { imagem: { prompt } });
    const { topic, detalhes } = splitPrompt(prompt);
    const art = await generateOne({ topic, detalhes, objetivo: titulo.slice(0, 300) }, settings, 0);
    const imagem = await toJpegDataUrl(art.imageUrl);
    URL.revokeObjectURL(art.imageUrl);
    await saveImage(id, imagem);
  } catch (error) {
    set(id, { running: false, error: messageOf(error), unsaved: null });
  }
}
