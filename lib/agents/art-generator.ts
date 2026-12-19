// O gerador de arte de verdade do Diretor de arte: faz o mesmo que a tela Criar post pede ao servidor, reaproveitando as
// funções de `lib/generate/` e `lib/ref-art.ts` SEM alterá-las. Primeiro tenta a arte completa com os posts de exemplo da
// marca (`generateFullArt`); se não der, a foto de fundo (`generateImage`) montada no template pela rota `/api/og`. Se nenhuma
// IA entrega a imagem, lança `ArtImageError`: NÃO existe imagem padrão. Isto gasta IA: só o `art-server.ts` o liga.
import { POST as renderTemplate } from '@/app/api/og/route';
import { formatKindOfSize, layoutsFor, LAYOUT_KINDS, withoutLogos, type Brand, type LayoutKind } from '@/lib/brand';
import { ArtImageError, type ArtGenerator, type ArtImage } from '@/lib/agents/art-director';
import { FORMAT_ID_OF } from '@/lib/agents/executor';
import { plainTitle } from '@/lib/agents/order-output';
import type { PostDraft } from '@/lib/agents/order-types';
import { getFormat, type PostFormat } from '@/lib/formats';
import { generateFullArt } from '@/lib/generate/full-art';
import { buildImagePrompt, describeImageFailure, generateImage, ImageFailure } from '@/lib/generate/image';
import { buildPostPrompt } from '@/lib/generate/post-prompt';
import { IMAGE_SPEC_KEYS, type ImageSpecKey, type PostContent, type Variety } from '@/lib/generate/types';
import { FRAMINGS, loadRecentPosts } from '@/lib/generate/variety';
import { RefArtError } from '@/lib/ref-art';

/** Os bytes e o tipo de uma imagem em `data:image/...;base64,...`; null se não for uma. */
export function decodeDataUrl(url: string): { type: string; bytes: Uint8Array } | null {
  const m = /^data:(image\/[\w.+-]+);base64,([\s\S]+)$/.exec(url);
  return m ? { type: m[1], bytes: new Uint8Array(Buffer.from(m[2], 'base64')) } : null;
}

/**
 * O conteúdo do post que a geração de imagem usa, a partir do rascunho do Redator. O rascunho não guarda o prompt da cena
 * (só o texto), então a cena sai do assunto e do título, em inglês como o resto do prompt da foto.
 */
export function contentFromDraft(draft: PostDraft, format: PostFormat, brand: Brand): PostContent {
  const allowed = layoutsFor(brand, formatKindOfSize(format.width, format.height)).map((l) => l.tipo);
  const layout: LayoutKind = (LAYOUT_KINDS as readonly string[]).includes(draft.layout) && (allowed as string[]).includes(draft.layout) ? (draft.layout as LayoutKind) : allowed[0];
  const topic = (draft.tema || plainTitle(draft.titulo)).replace(/\s+/g, ' ').trim();
  const headline = plainTitle(draft.titulo).replace(/\s+/g, ' ').trim();
  const image_spec = Object.fromEntries(IMAGE_SPEC_KEYS.map((k) => [k, ''])) as Record<ImageSpecKey, string>;
  return {
    layout,
    eyebrow: draft.eyebrow,
    titulo: draft.titulo,
    subtitulo: draft.subtitulo,
    itens: draft.itens,
    cta: draft.cta,
    legenda: draft.legenda,
    image_prompt: `Realistic editorial photo that illustrates the theme "${topic}" for a social media post titled "${headline}". Natural light, authentic people or objects tied to the theme, professional and welcoming mood. No text in the image`,
    image_spec
  };
}

/** Ajusta a imagem ao tamanho exato do formato (preenche e corta o excesso, como `coverToPng` faz no navegador). */
async function coverToSize(bytes: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  const sharp = (await import('sharp')).default;
  return new Uint8Array(await sharp(bytes).resize(width, height, { fit: 'cover' }).png().toBuffer());
}

/** Monta a arte pelo template: a rota `/api/og` recebe a foto de fundo e devolve o PNG pronto. */
async function renderByTemplate(content: PostContent, format: PostFormat, brand: Brand, bgUrl: string): Promise<Uint8Array> {
  const res = await renderTemplate(
    new Request('http://localhost/api/og', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        layout: content.layout,
        eyebrow: content.eyebrow,
        titulo: content.titulo,
        subtitulo: content.subtitulo,
        itens: content.itens,
        cta: content.cta,
        bgUrl,
        formato: format.id,
        brand
      })
    })
  );
  if (!res.ok) throw new ArtImageError('A imagem foi criada, mas não foi possível montar a arte do post.');
  return new Uint8Array(await res.arrayBuffer());
}

/** O mesmo número para o mesmo carrossel: todos os slides saem com o mesmo enquadramento. */
const seriesIndex = (serie: string, size: number): number => [...serie].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100_003, 0) % size;

export const generateArtImage: ArtGenerator = async ({ draft, brand, slide }): Promise<ArtImage> => {
  const format = getFormat(draft.formatoId) ?? getFormat(FORMAT_ID_OF[draft.formato]);
  if (!format) throw new ArtImageError('O formato deste post não existe mais na lista de formatos.');
  const content = contentFromDraft(draft, format, brand);
  if (slide) {
    content.image_prompt = `${content.image_prompt}. This is slide ${slide.ordem} of ${slide.total} of one Instagram carousel: keep exactly the same color palette, typography, logo position, card style and photo treatment on every slide`;
  }
  // No carrossel o que importa é a semelhança entre os slides, não a variedade
  const variety: Variety = slide
    ? { framing: FRAMINGS[seriesIndex(slide.serie, FRAMINGS.length)], recent: [] }
    : { framing: FRAMINGS[Math.floor(Math.random() * FRAMINGS.length)], recent: await loadRecentPosts() };

  // Arte completa pela IA com os posts de exemplo da marca; se falhar, cai para a foto de fundo + template (como em /api/generate)
  let fullArt: Awaited<ReturnType<typeof generateFullArt>> | null = null;
  let warning = '';
  try {
    fullArt = await generateFullArt(content, format, brand, variety);
    warning = fullArt.warning ?? '';
  } catch (err) {
    const reason = err instanceof RefArtError ? err.message : describeImageFailure(err);
    warning = `A arte com referências não deu certo: ${reason.replace(/\.$/, '')}. Usei o modo por template no lugar.`;
  }

  const post = buildPostPrompt(content, format, brand);
  const brandJson = JSON.stringify(withoutLogos(brand), null, 2);

  if (fullArt) {
    const decoded = decodeDataUrl(fullArt.url);
    if (!decoded) throw new ArtImageError('A IA respondeu com uma imagem que não deu para ler.');
    const built = buildImagePrompt(content, format, brand);
    return {
      bytes: await coverToSize(decoded.bytes, format.width, format.height),
      type: 'image/png',
      provider: fullArt.provider,
      prompt: built.prompt,
      json: { ...built.json, modo: 'referencias', referencias: fullArt.refNames },
      postPrompt: post.prompt,
      postJson: post.json,
      warning,
      brandJson
    };
  }

  let background;
  try {
    background = await generateImage(content, format, brand);
  } catch (err) {
    if (err instanceof ImageFailure) throw new ArtImageError(err.message);
    throw err;
  }
  return {
    bytes: await renderByTemplate(content, format, brand, background.url),
    type: 'image/png',
    provider: background.provider,
    prompt: background.prompt,
    json: background.json,
    postPrompt: post.prompt,
    postJson: post.json,
    warning,
    brandJson
  };
};
