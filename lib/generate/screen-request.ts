// Pedido de um post às rotas do app e o que se faz com a resposta. Sem React: a tela só liga o estado.
import { errorFrom, KeepAliveError, readKeepAliveJson } from '@/lib/api-client';
import { withoutLogos, type Brand } from '@/lib/brand';
import type { CalendarEntry } from '@/lib/calendar';
import type { PostFormat } from '@/lib/formats';
import { coverToPng } from '@/lib/image-tools';
import type { PostInput } from '@/lib/post-store';
import type { ArtMode } from '@/lib/samples';
import type { FailedPostText, GeneratedPost, Provider } from './screen-types';

// A resposta da geração tem muitos campos; a tela lê só os que usa
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PostResponse = any;

/** A imagem não saiu, mas o texto sim: a tela mostra o motivo e o texto, e não salva nada. */
export class ImageFailedError extends Error {
  constructor(
    message: string,
    readonly texto: FailedPostText
  ) {
    super(message);
  }
}

/** O texto que veio com o erro de imagem, ou null se o corpo não é um erro de imagem completo. */
function failedTextOf(body: unknown): FailedPostText | null {
  if (typeof body !== 'object' || body === null || !('imageError' in body) || body.imageError !== true) return null;
  const texto = 'texto' in body ? body.texto : null;
  if (typeof texto !== 'object' || texto === null) return null;
  const t = texto as Partial<FailedPostText>;
  if (typeof t.titulo !== 'string' || typeof t.legenda !== 'string') return null;
  return {
    layout: t.layout ?? 'cartao',
    eyebrow: t.eyebrow ?? '',
    titulo: t.titulo.replace(/\*\*/g, ''),
    subtitulo: t.subtitulo ?? '',
    itens: Array.isArray(t.itens) ? t.itens.filter((i): i is string => typeof i === 'string') : [],
    cta: t.cta ?? '',
    legenda: t.legenda,
    usedProvider: t.usedProvider ?? '',
    modoAviso: t.modoAviso ?? '',
    formato: t.formato ?? ''
  };
}

export interface PostRequest {
  topic: string;
  objetivo: string;
  /** Dia do calendário que abriu a tela, se houver. */
  entry: CalendarEntry | undefined;
  /** Detalhes do pedido quando ele não vem do calendário. */
  detalhes?: string;
  provider: Provider;
  format: PostFormat;
  artMode: ArtMode;
  brand: Brand;
}

/**
 * Gera o texto (/api/generate) e a arte: pronta pela IA (modo com referências) ou montada por /api/og.
 * `onArt` avisa a tela que o texto chegou (e o entrega) e a arte começou.
 */
export async function requestPost(
  { topic, objetivo, entry, detalhes, provider, format, artMode, brand }: PostRequest,
  signal: AbortSignal,
  onArt: (data: PostResponse) => void
): Promise<{ data: PostResponse; blob: Blob }> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: topic.trim(),
      objetivo: objetivo.trim(),
      detalhes: detalhes ?? entry?.detalhes ?? '',
      dataPost: entry?.date,
      provider,
      formato: format.id,
      modoArte: artMode,
      brand: withoutLogos(brand)
    }),
    signal
  });
  if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível gerar o texto do post.'));
  let data: PostResponse;
  try {
    data = await readKeepAliveJson<PostResponse>(res, 'Não foi possível gerar o texto do post.');
  } catch (err) {
    // Antes de qualquer pedido de arte ou gravação: sem imagem, nada segue
    const texto = err instanceof KeepAliveError ? failedTextOf(err.body) : null;
    if (texto && err instanceof Error) throw new ImageFailedError(err.message, texto);
    throw err;
  }

  onArt(data);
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
