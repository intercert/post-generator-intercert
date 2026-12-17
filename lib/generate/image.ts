// Prompt da foto de fundo e geração da imagem, com fallback entre provedores. Se nenhum entrega a imagem, falha:
// o painel nunca troca a foto por uma imagem padrão.
import { gemini, openai, tryModels } from '@/lib/ai-clients';
import { ApiError } from '@/lib/api-error';
import { geminiTokens, tracked } from '@/lib/ai/track';
import { type Brand, type LayoutKind } from '@/lib/brand';
import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import { ORIENTATION_EN } from '@/lib/generate/post-prompt';
import { type ImageResult, type PostContent } from '@/lib/generate/types';
import { GEMINI_IMAGE_MODELS } from '@/lib/ref-art';

// Como a foto deve ser composta para cada layout (a arte é montada por código, a IA só faz a imagem)
export const LAYOUT_IMAGE_HINT: Record<LayoutKind, string> = {
  cartao: 'subject centered and well framed for a rounded card crop, medium shot, no important detail at the edges',
  'tela-cheia':
    'full-bleed photo, subject occupying the right 60 percent of the frame, left side calmer and darker so text boxes can sit on top',
  produto:
    'clean product mockup (laptop or phone) centered on a light neutral background, screen showing a generic dashboard in the brand colors, soft shadow'
};

export const NEGATIVE_PROMPT = 'text, letters, words, logo, watermark, signature, cartoon, clutter, low quality, blurry';

/** Nenhuma IA de imagem entregou a imagem. Não tem imagem de reserva: a rota responde o motivo e o texto já gerado. */
export class ImageFailure extends ApiError {}

export function describeImageFailure(err: unknown): string {
  const status = (err as { status?: unknown }).status;
  if (status === 402) {
    return 'Os créditos pré-pagos do Gemini acabaram. Adicione saldo em ai.studio/projects (projeto da sua chave) e tente de novo.';
  }
  if (status === 429) {
    return 'Sem cota para gerar imagens nesta chave (o plano gratuito do Gemini não inclui imagens). Ative o faturamento no Gemini ou configure OPENAI_API_KEY.';
  }
  return 'A IA de imagem não respondeu.';
}

// Monta o prompt final e o JSON da imagem a partir do conteúdo da IA e do perfil da marca
export function buildImagePrompt(content: PostContent, format: PostFormat, brand: Brand) {
  const prompt = [
    content.image_prompt,
    LAYOUT_IMAGE_HINT[content.layout],
    `${ORIENTATION_EN[format.orientation]} ${format.imagenRatio} aspect ratio`,
    `color palette: ${brand.corPrimaria} primary, ${brand.corDestaque} accent, ${brand.corFundo} light background`,
    'no text, no watermark'
  ]
    .filter(Boolean)
    .map((part) => part.replace(/[.\s]+$/, ''))
    .join(', ');

  const negative = [NEGATIVE_PROMPT, brand.evitar].filter(Boolean).join(', ');
  const spec = Object.fromEntries(Object.entries(content.image_spec).filter(([, value]) => value));

  const json = {
    prompt,
    negative_prompt: negative,
    aspect_ratio: format.imagenRatio,
    size: format.dalleSize,
    target: `${NETWORK_LABELS[format.network]} - ${format.label} (${format.width}x${format.height}px)`,
    layout: content.layout,
    ...spec,
    style: brand.estiloImagem,
    color_palette: { primary: brand.corPrimaria, accent: brand.corDestaque, background: brand.corFundo }
  };

  return { prompt, json };
}

// Geração de imagem com fallback; tamanho e proporção seguem o formato
export async function generateImage(content: PostContent, format: PostFormat, brand: Brand): Promise<ImageResult> {
  const { prompt, json } = buildImagePrompt(content, format, brand);
  const done = (url: string, provider: string): ImageResult => ({ url, provider, prompt, json });
  let failure: unknown;

  // 1. Tentar DALL-E 3
  if (openai) {
    const client = openai;
    try {
      const imgRes = await tracked({ task: 'imagem-post', provider: 'openai', model: 'dall-e-3', images: 1 }, () =>
        client.images.generate({
          model: 'dall-e-3',
          prompt,
          size: format.dalleSize,
          quality: 'standard'
        })
      );
      if (imgRes.data?.[0]?.url) return done(imgRes.data[0].url, 'DALL-E 3');
    } catch (e) {
      console.warn('Falha no DALL-E 3, tentando provedor alternativo...', e);
      failure = e;
    }
  }

  // 2. Imagem pelo Gemini (modelos de imagem usam generateContent; o Imagen não está disponível nesta chave)
  if (gemini) {
    const client = gemini;
    try {
      const res = await tryModels(GEMINI_IMAGE_MODELS, (model) =>
        tracked(
          { task: 'imagem-post', provider: 'gemini', model, images: 1 },
          () =>
            client.models.generateContent({
              model,
              contents: prompt,
              config: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: format.imagenRatio } }
            }),
          geminiTokens
        )
      );
      const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        return done(`data:${part.inlineData.mimeType ?? 'image/png'};base64,${part.inlineData.data}`, 'Gemini (imagem)');
      }
    } catch (e) {
      console.warn('Falha na imagem do Gemini:', e);
      failure = e;
    }
  }

  // Sem imagem não há arte: o dono vê o motivo em vez de uma foto sem relação com o post
  const prefix = 'A imagem do post não foi gerada.';
  if (!openai && !gemini) throw new ImageFailure(`${prefix} Nenhuma IA de imagem está configurada.`, 503);
  // Configurada mas sem imagem na resposta (sem erro): ainda é "não respondeu", não "não configurada"
  throw new ImageFailure(`${prefix} ${failure ? describeImageFailure(failure) : 'A IA de imagem não respondeu.'}`, 502);
}
