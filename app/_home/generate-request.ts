// Pedido de um post às rotas do app e o que se faz com a resposta. Sem React: a tela só liga o estado.
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';
import { withoutLogos, type Brand } from '@/lib/brand';
import type { CalendarEntry } from '@/lib/calendar';
import type { PostFormat } from '@/lib/formats';
import { coverToPng } from '@/lib/image-tools';
import type { PostInput } from '@/lib/post-store';
import type { ArtMode } from '@/lib/samples';
import type { GeneratedPost, Provider } from './types';

// A resposta da geração tem muitos campos; a tela lê só os que usa
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PostResponse = any;

export interface PostRequest {
  topic: string;
  objetivo: string;
  /** Dia do calendário que abriu a tela, se houver. */
  entry: CalendarEntry | undefined;
  provider: Provider;
  format: PostFormat;
  artMode: ArtMode;
  brand: Brand;
}

/**
 * Gera o texto (/api/generate) e a arte: pronta pela IA (modo com referências) ou montada por /api/og.
 * `onArt` avisa a tela que o texto chegou e a arte começou.
 */
export async function requestPost(
  { topic, objetivo, entry, provider, format, artMode, brand }: PostRequest,
  signal: AbortSignal,
  onArt: () => void
): Promise<{ data: PostResponse; blob: Blob }> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: topic.trim(),
      objetivo: objetivo.trim(),
      detalhes: entry?.detalhes ?? '',
      dataPost: entry?.date,
      provider,
      formato: format.id,
      modoArte: artMode,
      brand: withoutLogos(brand)
    }),
    signal
  });
  if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível gerar o texto do post.'));
  const data = await readKeepAliveJson<PostResponse>(res, 'Não foi possível gerar o texto do post.');

  onArt();
  let blob: Blob;
  if (data.modo === 'referencias' && data.artImageUrl) {
    // A IA já entregou a arte pronta; só ajustamos ao tamanho exato do formato
    blob = await coverToPng(data.artImageUrl, format.width, format.height);
  } else {
    const og = await fetch('/api/og', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        layout: data.layout,
        eyebrow: data.eyebrow,
        titulo: data.titulo,
        subtitulo: data.subtitulo,
        itens: data.itens,
        cta: data.cta,
        bgUrl: data.bgImageUrl,
        formato: format.id,
        brand
      }),
      signal
    });
    if (!og.ok) throw new Error(await errorFrom(og, 'Não foi possível montar a arte do post.'));
    blob = await og.blob();
  }
  return { data, blob };
}

const cleanTitle = (data: PostResponse): string => String(data.titulo).replace(/\*\*/g, '');

/** O post como a tela o mostra. `now` entra no nome do arquivo baixado. */
export function toGeneratedPost(data: PostResponse, format: PostFormat, imageUrl: string, now: number): GeneratedPost {
  return {
    titulo: cleanTitle(data),
    usedProvider: data.usedProvider,
    imageUrl,
    fileName: `post-${format.id}-${now}.png`,
    format,
    layout: data.layout,
    imageProvider: data.imageProvider,
    imageWarning: data.imageWarning ?? '',
    modoAviso: data.modoAviso ?? '',
    modo: data.modo === 'referencias' ? 'referencias' : 'template',
    imagePrompt: data.imagePrompt,
    imageJson: JSON.stringify(data.imageJson, null, 2),
    postPrompt: data.postPrompt,
    postJson: JSON.stringify(data.postJson, null, 2),
    brandJson: JSON.stringify(data.brand, null, 2)
  };
}

/** O que se guarda no banco quando a geração veio de um dia do calendário. */
export function toSavePayload(data: PostResponse, format: PostFormat, entry: CalendarEntry, image: Blob): PostInput {
  return {
    date: entry.date,
    slot: entry.slot,
    titulo: cleanTitle(data),
    layout: data.layout,
    formatId: format.id,
    legenda: data.legenda,
    usedProvider: data.usedProvider,
    imageProvider: data.imageProvider,
    imageWarning: data.imageWarning ?? '',
    imagePrompt: data.imagePrompt,
    imageJson: JSON.stringify(data.imageJson, null, 2),
    postPrompt: data.postPrompt,
    postJson: JSON.stringify(data.postJson, null, 2),
    brandJson: JSON.stringify(data.brand, null, 2),
    image
  };
}
