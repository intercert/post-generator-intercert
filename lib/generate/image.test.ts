// R-22: sem nenhuma IA de imagem configurada, generateImage falha com o motivo (503) e nunca devolve uma foto padrão.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/ai-clients', () => ({ openai: null, gemini: null, tryModels: vi.fn() }));

import { normalizeBrand } from '@/lib/brand';
import { DEFAULT_FORMAT_ID, getFormat } from '@/lib/formats';
import { generateImage, ImageFailure } from '@/lib/generate/image';
import type { PostContent } from '@/lib/generate/types';

const content: PostContent = {
  layout: 'cartao',
  eyebrow: 'DIA',
  titulo: 'Título',
  subtitulo: 'Apoio',
  itens: ['a'],
  cta: 'Saiba mais',
  legenda: 'Legenda',
  image_prompt: 'Pessoas em uma reunião.',
  image_spec: { subject: '', scene: '', lighting: '', camera: '', composition: '', mood: '' }
};

describe('R-22 generateImage sem IA configurada', () => {
  it('lança ImageFailure 503 com o motivo, sem imagem de reserva', async () => {
    const error = await generateImage(content, getFormat(DEFAULT_FORMAT_ID)!, normalizeBrand({})).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImageFailure);
    expect((error as ImageFailure).status).toBe(503);
    expect((error as ImageFailure).message).toBe('A imagem do post não foi gerada. Nenhuma IA de imagem está configurada.');
  });
});
