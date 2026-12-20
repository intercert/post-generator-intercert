import { NextResponse } from 'next/server';
import { parseProvider, PROVIDER_LABELS, providerOrder, withRetry } from '@/lib/ai-clients';
import { ApiError, errorResponse, jsonBody } from '@/lib/api-error';
import { assertWithinDailyBudget } from '@/lib/ai/budget-guard';
import { normalizeBrand, withoutLogos } from '@/lib/brand';
import { formatDay, parseISO } from '@/lib/calendar';
import { getFormat } from '@/lib/formats';
import { generateFullArt } from '@/lib/generate/full-art';
import { buildImagePrompt, describeImageFailure, generateImage, ImageFailure } from '@/lib/generate/image';
import { parsePost } from '@/lib/generate/parse-post';
import { buildPostPrompt } from '@/lib/generate/post-prompt';
import { RUNNERS } from '@/lib/generate/providers';
import { type VarietyWithMemory } from '@/lib/generate/system-prompt';
import { type FullArt, type PostContent, type PostRequest } from '@/lib/generate/types';
import { FRAMINGS, loadRecentPosts } from '@/lib/generate/variety';
import { loadActiveClientMemory } from '@/lib/agents/memory-repo';
import { loadBusinessText } from '@/lib/business/load';
import { currentWorkspaceId } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { RefArtError } from '@/lib/ref-art';
import { type ArtMode, parseArtMode } from '@/lib/samples';

// Gerar a arte completa com referências é mais lento que a foto de fundo
export const maxDuration = 180;

const MAX_TOPIC_LENGTH = 500;
const MAX_OBJETIVO_LENGTH = 300;
const MAX_DETALHES_LENGTH = 600;

async function generatePost(req: Request): Promise<Response> {
  try {
    const body = await jsonBody(req);

    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    if (!topic) throw new ApiError('Informe um tema.', 400);
    if (topic.length > MAX_TOPIC_LENGTH) {
      throw new ApiError(`O tema deve ter até ${MAX_TOPIC_LENGTH} caracteres.`, 400);
    }

    const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
    const postDate = parseISO(body.dataPost);
    const request: PostRequest = {
      topic,
      objetivo: text(body.objetivo, MAX_OBJETIVO_LENGTH),
      detalhes: text(body.detalhes, MAX_DETALHES_LENGTH),
      dataPost: postDate ? formatDay(body.dataPost as string, true) : ''
    };

    const provider = parseProvider(body.provider, 'openai');
    const artMode = parseArtMode(body.modoArte);

    const format = getFormat(body.formato);
    if (!format) throw new ApiError('Formato inválido. Escolha uma rede e um formato da lista.', 400);

    const brand = normalizeBrand(body.brand);
    const order = providerOrder(provider);
    await assertWithinDailyBudget();
    const memoria = await loadActiveClientMemory();
    const ficha = await currentWorkspaceId().then(loadBusinessText, () => '');
    const variety: VarietyWithMemory = {
      framing: FRAMINGS[Math.floor(Math.random() * FRAMINGS.length)],
      recent: await loadRecentPosts(),
      // A memória do cliente ativo (só o que o dono deixou ligado); sem ela o prompt fica igual ao de antes
      ...(memoria ? { memoria } : {}),
      ...(ficha ? { ficha } : {})
    };

    let content: PostContent | null = null;
    let usedProvider = '';

    for (const p of order) {
      try {
        const raw = await withRetry(() => RUNNERS[p](request, format, brand, variety));
        console.log(`Resposta bruta de ${p}:`, raw);
        content = parsePost(raw, format, brand);
        usedProvider = PROVIDER_LABELS[p];
        break;
      } catch (err) {
        console.warn(`Provedor ${p} falhou ou devolveu JSON inválido. Tentando o próximo...`, err);
      }
    }

    if (!content) {
      throw new ApiError('Os modelos de IA não conseguiram gerar o texto. Tente novamente em instantes.', 502);
    }

    // Arte completa pela IA com referências; se falhar, cai para a foto de fundo + template
    let fullArt: FullArt | null = null;
    let modeNotice = '';
    if (artMode === 'referencias') {
      try {
        fullArt = await generateFullArt(content, format, brand, variety);
        modeNotice = fullArt.warning ?? '';
      } catch (err) {
        console.warn('Falha na arte com referências, usando o modo por template:', err);
        const reason = err instanceof RefArtError ? err.message : describeImageFailure(err);
        modeNotice = `A arte com referências não deu certo: ${reason.replace(/\.$/, '')}. Usei o modo por template no lugar.`;
      }
    }

    const post = buildPostPrompt(content, format, brand);
    let image;
    try {
      image = fullArt ? { ...buildImagePrompt(content, format, brand), url: '', provider: fullArt.provider } : await generateImage(content, format, brand);
    } catch (err) {
      if (!(err instanceof ImageFailure)) throw err;
      // O texto já foi escrito: vai junto com o erro para a pessoa não perdê-lo (sem a marca, que carrega os logos)
      const failed = buildImagePrompt(content, format, brand);
      return NextResponse.json(
        {
          error: err.message,
          imageError: true,
          texto: {
            layout: content.layout,
            eyebrow: content.eyebrow,
            titulo: content.titulo,
            subtitulo: content.subtitulo,
            itens: content.itens,
            cta: content.cta,
            legenda: content.legenda,
            usedProvider,
            modoAviso: modeNotice,
            formato: format.id,
            imagePrompt: failed.prompt,
            imageJson: failed.json,
            postPrompt: post.prompt,
            postJson: post.json
          }
        },
        { status: err.status }
      );
    }
    console.log('Prompt da imagem:', image.prompt);

    return NextResponse.json({
      layout: content.layout,
      eyebrow: content.eyebrow,
      titulo: content.titulo,
      subtitulo: content.subtitulo,
      itens: content.itens,
      cta: content.cta,
      legenda: content.legenda,
      usedProvider,
      modo: (fullArt ? 'referencias' : 'template') satisfies ArtMode,
      modoAviso: modeNotice,
      artImageUrl: fullArt?.url ?? '',
      refsUsadas: fullArt?.refCount ?? 0,
      bgImageUrl: image.url,
      imageProvider: image.provider,
      imageWarning: '',
      imagePrompt: image.prompt,
      imageJson: fullArt ? { ...image.json, modo: 'referencias', referencias: fullArt.refNames } : image.json,
      postPrompt: post.prompt,
      postJson: post.json,
      brand: withoutLogos(brand),
      formato: format.id
    });
  } catch (error) {
    return errorResponse(error, '/api/generate');
  }
}

// A geração pode passar de 1 minuto; o keep-alive evita que o proxy do servidor devolva 504 antes do fim
export function POST(req: Request) {
  return withKeepAlive(() => generatePost(req));
}
