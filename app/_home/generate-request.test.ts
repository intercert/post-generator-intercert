import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeBrand } from '@/lib/brand';
import type { CalendarEntry } from '@/lib/calendar';
import { DEFAULT_FORMAT_ID, getFormat } from '@/lib/formats';
import { ImageFailedError, requestPost, toGeneratedPost, toSavePayload, type PostRequest } from './generate-request';

const format = getFormat(DEFAULT_FORMAT_ID)!;
const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg';
const brand = normalizeBrand({ nome: 'Acme', logo: LOGO });

const entry: CalendarEntry = {
  date: '2026-12-15',
  slot: 2,
  ocasioes: ['Dia do Teste'],
  objetivo: 'Engajar',
  detalhes: 'Contexto extra',
  status: 'pendente'
};

const data = {
  layout: 'cartao',
  eyebrow: 'DATA',
  titulo: '**Olá** mundo',
  subtitulo: 'Apoio',
  itens: ['a', 'b'],
  cta: 'Saiba mais',
  legenda: 'Legenda gerada',
  usedProvider: 'OpenAI',
  modo: 'template',
  bgImageUrl: 'https://img.test/fundo.jpg',
  imageProvider: 'OpenAI imagem',
  imagePrompt: 'prompt da foto',
  imageJson: { a: 1 },
  postPrompt: 'prompt do post',
  postJson: { b: 2 },
  brand: { nome: 'Acme' }
};

const request: PostRequest = {
  topic: '  Dia do Teste  ',
  objetivo: ' engajar ',
  entry,
  provider: 'claude',
  format,
  artMode: 'template',
  brand
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const bodyOf = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string);

describe('H-02 toGeneratedPost', () => {
  it('limpa o título, monta o nome do arquivo e indenta os JSON com 2 espaços', () => {
    const post = toGeneratedPost(data, format, 'blob:imagem', 1700000000000);
    expect(post).toEqual({
      titulo: 'Olá mundo',
      usedProvider: 'OpenAI',
      imageUrl: 'blob:imagem',
      fileName: `post-${format.id}-1700000000000.png`,
      format,
      layout: 'cartao',
      imageProvider: 'OpenAI imagem',
      imageWarning: '',
      modoAviso: '',
      modo: 'template',
      imagePrompt: 'prompt da foto',
      imageJson: '{\n  "a": 1\n}',
      postPrompt: 'prompt do post',
      postJson: '{\n  "b": 2\n}',
      brandJson: '{\n  "nome": "Acme"\n}'
    });
  });

  it('o modo só é "referencias" quando a resposta diz isso; avisos vêm da resposta', () => {
    expect(toGeneratedPost({ ...data, modo: 'referencias' }, format, 'u', 1).modo).toBe('referencias');
    expect(toGeneratedPost({ ...data, modo: 'qualquer' }, format, 'u', 1).modo).toBe('template');
    expect(toGeneratedPost({ ...data, modo: undefined }, format, 'u', 1).modo).toBe('template');
    const avisos = toGeneratedPost({ ...data, imageWarning: 'placeholder', modoAviso: 'caiu para o template' }, format, 'u', 1);
    expect(avisos.imageWarning).toBe('placeholder');
    expect(avisos.modoAviso).toBe('caiu para o template');
  });
});

describe('H-03 toSavePayload', () => {
  it('leva o dia, a posição, a legenda e a imagem, com o mesmo título limpo', () => {
    const blob = new Blob(['png']);
    const payload = toSavePayload({ ...data, imageWarning: 'placeholder' }, format, entry, blob);
    expect(payload).toEqual({
      date: '2026-12-15',
      slot: 2,
      titulo: 'Olá mundo',
      layout: 'cartao',
      formatId: format.id,
      legenda: 'Legenda gerada',
      usedProvider: 'OpenAI',
      imageProvider: 'OpenAI imagem',
      imageWarning: 'placeholder',
      imagePrompt: 'prompt da foto',
      imageJson: '{\n  "a": 1\n}',
      postPrompt: 'prompt do post',
      postJson: '{\n  "b": 2\n}',
      brandJson: '{\n  "nome": "Acme"\n}',
      image: blob
    });
    expect(payload.image).toBe(blob);
  });
});

describe('H-04 requestPost pelo caminho do template', () => {
  it('chama /api/generate e depois /api/og, avisa a etapa da arte e devolve dados e imagem', async () => {
    const png = new Blob(['png'], { type: 'image/png' });
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
      url === '/api/generate' ? Response.json(data) : new Response(png, { headers: { 'content-type': 'image/png' } })
    );
    vi.stubGlobal('fetch', fetchMock);
    const onArt = vi.fn(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const signal = new AbortController().signal;

    const result = await requestPost(request, signal, onArt);

    expect(result.data).toEqual(data);
    expect(await result.blob.text()).toBe('png');
    expect(onArt).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/generate', '/api/og']);

    const [generate, og] = fetchMock.mock.calls;
    expect((generate[1] as RequestInit).signal).toBe(signal);
    expect((og[1] as RequestInit).signal).toBe(signal);
    expect(bodyOf(generate)).toEqual({
      topic: 'Dia do Teste',
      objetivo: 'engajar',
      detalhes: 'Contexto extra',
      dataPost: '2026-12-15',
      provider: 'claude',
      formato: format.id,
      modoArte: 'template',
      brand: { ...brand, logo: '', logoClara: '' }
    });
    expect(bodyOf(og)).toEqual({
      layout: 'cartao',
      eyebrow: 'DATA',
      titulo: '**Olá** mundo',
      subtitulo: 'Apoio',
      itens: ['a', 'b'],
      cta: 'Saiba mais',
      bgUrl: 'https://img.test/fundo.jpg',
      formato: format.id,
      brand
    });
  });

  it('sem dia do calendário, não envia detalhes nem data', async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
      url === '/api/generate' ? Response.json(data) : new Response('x')
    );
    vi.stubGlobal('fetch', fetchMock);
    await requestPost({ ...request, entry: undefined }, new AbortController().signal, () => {});
    const body = bodyOf(fetchMock.mock.calls[0]);
    expect(body.detalhes).toBe('');
    expect(body).not.toHaveProperty('dataPost');
  });
});

describe('H-05 erros do pedido', () => {
  it('erro no corpo com status 200 (keep-alive) vira a mensagem dele, sem chamar /api/og', async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: 'Informe um tema.' }));
    vi.stubGlobal('fetch', fetchMock);
    const onArt = vi.fn();
    await expect(requestPost(request, new AbortController().signal, onArt)).rejects.toThrow('Informe um tema.');
    expect(onArt).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('/api/generate com status de erro usa a mensagem do corpo ou o texto do proxy', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Banco fora do ar.' }, { status: 503 })));
    await expect(requestPost(request, new AbortController().signal, () => {})).rejects.toThrow('Banco fora do ar.');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Gateway</html>', { status: 504 })));
    await expect(requestPost(request, new AbortController().signal, () => {})).rejects.toThrow(/demorou demais/);
  });

  it('/api/og com erro lança a mensagem do corpo ou o fallback da arte', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url === '/api/generate' ? Response.json(data) : Response.json({ error: 'Layout inválido.' }, { status: 400 })))
    );
    await expect(requestPost(request, new AbortController().signal, () => {})).rejects.toThrow('Layout inválido.');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url === '/api/generate' ? Response.json(data) : new Response('falhou', { status: 500 })))
    );
    await expect(requestPost(request, new AbortController().signal, () => {})).rejects.toThrow('Não foi possível montar a arte do post.');
  });
});

describe('R-22 erro de imagem no pedido', () => {
  const texto = {
    layout: 'cartao',
    eyebrow: 'DATA',
    titulo: '**Olá** mundo',
    subtitulo: 'Apoio',
    itens: ['a', 'b', 3],
    cta: 'Saiba mais',
    legenda: 'Legenda gerada',
    usedProvider: 'OpenAI',
    modoAviso: '',
    formato: format.id
  };
  const imageError = { error: 'A imagem do post não foi gerada. A IA de imagem não respondeu.', imageError: true, texto };

  it('lança um erro com a mensagem e o texto, sem pedir a arte nem salvar nada', async () => {
    const fetchMock = vi.fn(async () => Response.json(imageError));
    vi.stubGlobal('fetch', fetchMock);
    const onArt = vi.fn();
    const error = await requestPost(request, new AbortController().signal, onArt).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImageFailedError);
    const failed = error as ImageFailedError;
    expect(failed.message).toBe('A imagem do post não foi gerada. A IA de imagem não respondeu.');
    // título sem os asteriscos; só itens de texto
    expect(failed.texto).toMatchObject({ titulo: 'Olá mundo', legenda: 'Legenda gerada', itens: ['a', 'b'], usedProvider: 'OpenAI' });
    expect(onArt).not.toHaveBeenCalled();
    // só o /api/generate foi chamado: nem /api/og nem /api/posts
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe('/api/generate');
  });

  it('um erro comum, ou um imageError sem texto utilizável, segue como erro simples', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Informe um tema.' })));
    const plain = await requestPost(request, new AbortController().signal, () => {}).catch((e: unknown) => e);
    expect(plain).toBeInstanceOf(Error);
    expect(plain).not.toBeInstanceOf(ImageFailedError);

    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Sem texto.', imageError: true })));
    const noText = await requestPost(request, new AbortController().signal, () => {}).catch((e: unknown) => e);
    expect(noText).not.toBeInstanceOf(ImageFailedError);
    expect((noText as Error).message).toBe('Sem texto.');
  });
});
