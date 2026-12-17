// Testes do gerador de arte com TODAS as IAs, o renderizador e o redimensionamento simulados: nenhuma imagem real é
// gerada (custa dinheiro), sem rede, sem banco e sem chave de API.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand';
import { DRAFT } from '@/lib/agents/art-test-repo';
import { getFormat } from '@/lib/formats';

const h = vi.hoisted(() => ({
  state: {
    fullArt: null as null | (() => Promise<unknown>),
    image: null as null | (() => Promise<unknown>),
    og: null as null | ((req: Request) => Promise<Response>),
    resized: [] as Array<{ width: number; height: number }>,
    ogBody: null as null | Record<string, unknown>
  }
}));

vi.mock('@/app/api/og/route', () => ({
  POST: async (req: Request) => {
    h.state.ogBody = (await req.json()) as Record<string, unknown>;
    return (h.state.og ?? (async () => new Response(new Uint8Array([1, 2, 3]))))(req);
  }
}));
vi.mock('@/lib/generate/full-art', () => ({ generateFullArt: () => (h.state.fullArt as () => Promise<unknown>)() }));
vi.mock('@/lib/generate/image', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/generate/image')>();
  return { ...original, generateImage: () => (h.state.image as () => Promise<unknown>)() };
});
vi.mock('@/lib/generate/variety', () => ({ FRAMINGS: ['enquadramento de teste'], loadRecentPosts: async () => [] }));
vi.mock('sharp', () => ({
  default: () => ({
    resize(width: number, height: number) {
      h.state.resized.push({ width, height });
      return { png: () => ({ toBuffer: async () => Buffer.from([9, 9, 9]) }) };
    }
  })
}));

import { ArtImageError } from '@/lib/agents/art-director';
import { contentFromDraft, decodeDataUrl, generateArtImage } from '@/lib/agents/art-generator';
import { ImageFailure } from '@/lib/generate/image';
import { RefArtError } from '@/lib/ref-art';

const BRAND = { ...DEFAULT_BRAND, nome: 'InterCert', logo: 'data:image/png;base64,LOGOSECRETA', logoClara: 'data:image/png;base64,OUTRA' };
const FORMAT = getFormat('instagram-feed-quadrado')!;
const ARGS = { draft: DRAFT, brand: BRAND, date: '2026-12-18' };

const FULL_ART = { url: 'data:image/png;base64,AQID', provider: 'Gemini (arte completa, 3 referências)', prompt: 'p', refCount: 3, refNames: ['a', 'b', 'c'] };
const BACKGROUND = { url: 'https://exemplo.test/foto.png', provider: 'DALL-E 3', prompt: 'prompt da foto', json: { prompt: 'prompt da foto' } };

beforeEach(() => {
  h.state.fullArt = async () => FULL_ART;
  h.state.image = async () => BACKGROUND;
  h.state.og = null;
  h.state.resized = [];
  h.state.ogBody = null;
});

describe('decodeDataUrl', () => {
  it('lê o tipo e os bytes de uma imagem em base64', () => {
    expect(decodeDataUrl('data:image/png;base64,AQID')).toEqual({ type: 'image/png', bytes: new Uint8Array([1, 2, 3]) });
  });

  it('recusa o que não é uma imagem em base64', () => {
    expect(decodeDataUrl('https://exemplo.test/x.png')).toBeNull();
    expect(decodeDataUrl('data:text/html;base64,AAAA')).toBeNull();
    expect(decodeDataUrl('')).toBeNull();
  });
});

describe('contentFromDraft', () => {
  it('leva o texto do rascunho e monta a cena a partir do assunto, sem os ** do título', () => {
    const content = contentFromDraft(DRAFT, FORMAT, BRAND);
    expect(content).toMatchObject({ layout: 'cartao', titulo: DRAFT.titulo, itens: DRAFT.itens, legenda: DRAFT.legenda });
    expect(content.image_prompt).toContain(DRAFT.tema);
    expect(content.image_prompt).toContain('Seu certificado digital sempre em dia');
    expect(content.image_prompt).not.toContain('**');
    expect(Object.values(content.image_spec).every((v) => v === '')).toBe(true);
  });

  it('um layout que a marca não usa neste formato cai para o primeiro permitido', () => {
    const content = contentFromDraft({ ...DRAFT, layout: 'inexistente' }, FORMAT, BRAND);
    expect(['cartao', 'tela-cheia', 'produto']).toContain(content.layout);
  });
});

describe('generateArtImage', () => {
  it('com a arte completa pronta, ajusta ao tamanho do formato e não gasta a foto de fundo', async () => {
    const image = vi.fn(async () => BACKGROUND);
    h.state.image = image;
    const art = await generateArtImage(ARGS);
    expect(art.provider).toBe(FULL_ART.provider);
    expect(art.type).toBe('image/png');
    expect([...art.bytes]).toEqual([9, 9, 9]);
    expect(h.state.resized).toEqual([{ width: FORMAT.width, height: FORMAT.height }]);
    expect(image).not.toHaveBeenCalled();
    expect(art.json).toMatchObject({ modo: 'referencias', referencias: ['a', 'b', 'c'] });
  });

  it('a identidade guardada junto do post não leva as logos', async () => {
    const art = await generateArtImage(ARGS);
    expect(art.brandJson).toContain('InterCert');
    expect(art.brandJson).not.toContain('LOGOSECRETA');
    expect(art.brandJson).not.toContain('OUTRA');
  });

  it('sem posts de exemplo (ou se a arte completa falha), usa a foto de fundo e monta pelo template, e avisa', async () => {
    h.state.fullArt = async () => {
      throw new RefArtError('Não há posts de exemplo guardados.');
    };
    const art = await generateArtImage(ARGS);
    expect(art.provider).toBe('DALL-E 3');
    expect([...art.bytes]).toEqual([1, 2, 3]);
    expect(art.warning).toContain('Usei o modo por template');
    expect(h.state.ogBody).toMatchObject({ bgUrl: BACKGROUND.url, formato: FORMAT.id, titulo: DRAFT.titulo });
  });

  it('se nenhuma IA entrega a imagem, lança ArtImageError com o motivo e não existe imagem padrão', async () => {
    h.state.fullArt = async () => {
      throw new RefArtError('sem referências');
    };
    h.state.image = async () => {
      throw new ImageFailure('A imagem do post não foi gerada. Nenhuma IA de imagem está configurada.', 503);
    };
    const error = await generateArtImage(ARGS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ArtImageError);
    expect((error as Error).message).toBe('A imagem do post não foi gerada. Nenhuma IA de imagem está configurada.');
    expect(h.state.ogBody).toBeNull();
  });

  it('um erro que não é da imagem segue adiante (o núcleo troca por uma nota genérica)', async () => {
    h.state.fullArt = async () => {
      throw new RefArtError('sem referências');
    };
    h.state.image = async () => {
      throw new TypeError('quebrou');
    };
    await expect(generateArtImage(ARGS)).rejects.toBeInstanceOf(TypeError);
  });

  it('se o template não monta a arte, falha com uma nota em português', async () => {
    h.state.fullArt = async () => {
      throw new RefArtError('sem referências');
    };
    h.state.og = async () => Response.json({ error: 'Não foi possível carregar as fontes da arte.' }, { status: 500 });
    await expect(generateArtImage(ARGS)).rejects.toBeInstanceOf(ArtImageError);
  });
});
