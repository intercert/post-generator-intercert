// Testes de caracterização da rota /api/generate: passam pelo POST com as IAs, o banco e o Gemini simulados e
// guardam em snapshot o que a rota responde e o que ela envia às IAs. Servem de rede de segurança para dividir a
// rota em módulos: o que muda aqui muda o produto. Sem rede, sem banco e sem chave de API de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  // lib/ai-clients.ts lê as chaves ao carregar, então elas entram antes de qualquer import
  process.env.OPENAI_API_KEY = 'teste-openai';
  process.env.GEMINI_API_KEY = 'teste-gemini';
  process.env.ANTHROPIC_API_KEY = 'teste-claude';
  return {
    openaiChat: vi.fn(),
    openaiImage: vi.fn(),
    geminiGenerate: vi.fn(),
    claudeCreate: vi.fn(),
    findRecent: vi.fn(),
    pickReferences: vi.fn(),
    generateArt: vi.fn(),
    readArtText: vi.fn()
  };
});

vi.mock('openai', () => ({
  default: class {
    chat = { completions: { create: h.openaiChat } };
    images = { generate: h.openaiImage };
  }
}));
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: h.geminiGenerate };
  }
}));
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = { create: h.claudeCreate };
  }
}));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ post: { findMany: h.findRecent } }) }));
vi.mock('@/lib/db', () => ({ currentWorkspaceId: async () => 'workspace-teste' }));
vi.mock('@/lib/ref-art', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/ref-art')>()),
  pickReferences: h.pickReferences,
  generateArtWithReferences: h.generateArt,
  readArtText: h.readArtText
}));

import { POST } from './route';

const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg';
const FEED = 'instagram-feed-quadrado';
const STORY = 'instagram-story';

const aiPost = {
  layout: 'cartao',
  eyebrow: 'DIA DO TESTE',
  titulo: 'Um **título** de teste',
  subtitulo: 'Apoio ao título',
  itens: ['Item um', 'Item dois'],
  cta: 'Fale conosco',
  legenda: 'Legenda do post #teste',
  image_prompt: 'Pessoas em uma reunião de trabalho.',
  image_spec: {
    subject: 'team',
    scene: 'office',
    lighting: 'soft',
    camera: '35mm',
    composition: 'centered',
    mood: 'calm'
  }
};

const failure = (status: number) => Object.assign(new Error(`falha ${status}`), { status });

const openaiReplies = (content: unknown) =>
  h.openaiChat.mockResolvedValue({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] });
const claudeReplies = (content: unknown) =>
  h.claudeCreate.mockResolvedValue({ content: [{ type: 'text', text: typeof content === 'string' ? content : JSON.stringify(content) }] });
const geminiImage = (data = 'R0VNSU5J') =>
  ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data } }] } }] });

async function call(body: unknown) {
  const res = POST(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body)
    })
  );
  // O status é sempre 200 (keep-alive); a resposta de verdade é o JSON depois dos espaços
  return JSON.parse((await res.text()).trim());
}

const refs = {
  refs: [
    { label: 'Referência 1 (post real já publicado pela marca)', mimeType: 'image/jpeg', data: 'UkVGMQ==' },
    { label: 'Referência 2 (post real já publicado pela marca)', mimeType: 'image/jpeg', data: 'UkVGMg==' }
  ],
  logos: [{ label: 'LOGO OFICIAL (versão para fundo claro)', mimeType: 'image/png', data: 'TE9HTw==' }],
  otherKind: false
};
const artTexts = ['DIA DO TESTE', 'Um título de teste', 'Apoio ao título', 'Item um', 'Item dois', 'Fale conosco'];

beforeEach(() => {
  for (const fn of Object.values(h)) fn.mockReset();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0);
  for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {});
  openaiReplies(aiPost);
  h.openaiImage.mockResolvedValue({ data: [{ url: 'https://img.test/dalle.png' }] });
  h.geminiGenerate.mockRejectedValue(failure(400));
  h.claudeCreate.mockRejectedValue(failure(400));
  h.findRecent.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('G-01 caminho feliz pelo template', () => {
  it('responde com o post, os prompts e o JSON da imagem, e manda as mensagens certas à OpenAI', async () => {
    const res = await call({ topic: 'Dia do Teste', formato: FEED, brand: { nome: 'Acme' } });
    expect(res).toMatchSnapshot('resposta');
    expect(res.modo).toBe('template');
    expect(res.usedProvider).toBe('OpenAI (GPT-4o)');
    expect(h.openaiChat).toHaveBeenCalledTimes(1);
    expect(h.openaiChat.mock.calls[0][0]).toMatchSnapshot('pedido à OpenAI');
    expect(h.openaiImage.mock.calls[0][0]).toMatchSnapshot('pedido ao DALL-E');
  });
});

describe('G-02 pedido completo, em story', () => {
  it('leva data, direcionamento e detalhes ao prompt, usa os layouts de story e devolve a marca sem logo', async () => {
    const res = await call({
      topic: '  Dia do Contador ',
      objetivo: ' engajar a base ',
      detalhes: 'Mencionar o prazo da declaração',
      dataPost: '2026-12-22',
      formato: STORY,
      brand: {
        nome: 'Acme',
        logo: LOGO,
        logoClara: LOGO,
        layoutsStory: [{ tipo: 'tela-cheia', quando: 'Stories de impacto.', descricao: '' }],
        logoPosicaoStory: 'topo-esquerda'
      }
    });
    const [request] = h.openaiChat.mock.calls[0];
    const userMessage = request.messages[1].content as string;
    expect(userMessage).toContain('Criar post para o tema: Dia do Contador.');
    expect(userMessage).toContain('Data de publicação: 22 de dezembro de 2026.');
    expect(userMessage).toContain('DIRECIONAMENTO: engajar a base.');
    expect(userMessage).toContain('DETALHES DO PEDIDO: Mencionar o prazo da declaração');
    expect(res.brand.logo).toBe('');
    expect(res.brand.logoClara).toBe('');
    expect(res.layout).toBe('tela-cheia');
    expect(res.legenda).toBe('Legenda do post');
    expect(res.formato).toBe(STORY);
    expect(request).toMatchSnapshot('pedido à OpenAI');
    expect(res).toMatchSnapshot('resposta');
  });
});

describe('G-03 fallback entre provedores de texto', () => {
  it('cai do Gemini para o Claude, e o provedor escolhido vai primeiro', async () => {
    h.openaiChat.mockRejectedValue(failure(400));
    claudeReplies(aiPost);
    const res = await call({ topic: 'Tema', formato: FEED, provider: 'gemini' });
    expect(res.usedProvider).toBe('Anthropic Claude');
    expect(h.geminiGenerate.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');
    expect(h.geminiGenerate.mock.invocationCallOrder[0]).toBeLessThan(h.openaiChat.mock.invocationCallOrder[0]);
    expect(h.openaiChat.mock.invocationCallOrder[0]).toBeLessThan(h.claudeCreate.mock.invocationCallOrder[0]);
    expect(h.claudeCreate.mock.calls[0][0]).toMatchSnapshot('pedido ao Claude');
  });

  it('o Gemini tenta os três modelos de texto antes de desistir', async () => {
    await call({ topic: 'Tema', formato: FEED, provider: 'gemini' });
    const textModels = h.geminiGenerate.mock.calls.map(([arg]) => arg.model).filter((m) => !String(m).includes('image'));
    expect(textModels.slice(0, 3)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']);
  });

  it('quando todos falham, responde 502 dentro do corpo', async () => {
    h.openaiChat.mockRejectedValue(failure(400));
    const res = await call({ topic: 'Tema', formato: FEED });
    expect(res).toEqual({ error: 'Os modelos de IA não conseguiram gerar o texto. Tente novamente em instantes.' });
  });
});

describe('G-04 validação do JSON que a IA devolve', () => {
  it('layout fora da marca vira o primeiro permitido; itens e image_spec são limpos', async () => {
    openaiReplies({
      ...aiPost,
      layout: 'produto',
      itens: ['a', '', 7, 'b'.repeat(80), 'c', 'd', 'e', 'f'],
      image_spec: { subject: ' team ', scene: 5, lighting: '' }
    });
    const res = await call({ topic: 'Tema', formato: FEED });
    expect(res.layout).toBe('cartao');
    expect(res.itens).toEqual(['a', 'b'.repeat(60), 'c', 'd', 'e']);
    expect(res.imageJson.subject).toBe('team');
    expect(res.imageJson).not.toHaveProperty('scene');
    expect(res.imageJson).not.toHaveProperty('lighting');
  });

  it('aceita o JSON dentro de um bloco markdown', async () => {
    openaiReplies('Aqui está:\n```json\n' + JSON.stringify(aiPost) + '\n```');
    const res = await call({ topic: 'Tema', formato: FEED });
    expect(res.titulo).toBe(aiPost.titulo);
  });

  it('no story tira as hashtags da legenda', async () => {
    openaiReplies({ ...aiPost, legenda: 'Texto #um #dois fim' });
    const res = await call({ topic: 'Tema', formato: STORY });
    expect(res.legenda).toBe('Texto fim');
  });

  it.each([
    ['legenda acima do limite do formato', { ...aiPost, legenda: 'x'.repeat(2300) }],
    ['story com texto de apoio acima de 300 caracteres', { ...aiPost, legenda: 'x'.repeat(301), __formato: STORY }],
    ['título ausente', { ...aiPost, titulo: '' }],
    ['título acima de 120 caracteres', { ...aiPost, titulo: 'x'.repeat(121) }],
    ['image_prompt ausente', { ...aiPost, image_prompt: undefined }],
    ['texto sem JSON', 'não consigo ajudar com isso']
  ])('%s derruba o provedor e, sem outro, vira 502', async (_nome, reply) => {
    const formato = typeof reply === 'object' && '__formato' in reply ? STORY : FEED;
    openaiReplies(reply);
    const res = await call({ topic: 'Tema', formato });
    expect(res).toEqual({ error: 'Os modelos de IA não conseguiram gerar o texto. Tente novamente em instantes.' });
  });
});

describe('G-05 imagem de fundo', () => {
  it('usa o Gemini quando o DALL-E falha', async () => {
    h.openaiImage.mockRejectedValue(failure(400));
    h.geminiGenerate.mockResolvedValue(geminiImage());
    const res = await call({ topic: 'Tema', formato: FEED });
    expect(res.imageProvider).toBe('Gemini (imagem)');
    expect(res.bgImageUrl).toBe('data:image/png;base64,R0VNSU5J');
    expect(res.imageWarning).toBe('');
    expect(h.geminiGenerate.mock.calls[0][0]).toMatchSnapshot('pedido de imagem ao Gemini');
  });

  describe('R-22 sem imagem não há foto padrão: a rota responde o motivo e leva o texto', () => {
    const failed = async () => call({ topic: 'Tema', formato: FEED });

    it('com falta de créditos (402), responde o erro com o motivo e o texto', async () => {
      h.openaiImage.mockRejectedValue(failure(400));
      h.geminiGenerate.mockRejectedValue(failure(402));
      const res = await failed();
      expect(res.imageError).toBe(true);
      expect(res.error).toMatchSnapshot('erro 402');
      expect(res.texto).toMatchSnapshot('texto que acompanha o erro');
      expect(JSON.stringify(res).toLowerCase()).not.toContain('unsplash');
    });

    it('sem cota (429), responde o erro com o motivo da cota', async () => {
      h.openaiImage.mockRejectedValue(failure(429));
      h.geminiGenerate.mockResolvedValue({ candidates: [] });
      const res = await failed();
      expect(res.imageError).toBe(true);
      expect(res.error).toMatchSnapshot('erro 429');
    });

    it('outro erro usa o motivo genérico; resposta sem imagem e sem erro também', async () => {
      h.openaiImage.mockRejectedValue(failure(400));
      h.geminiGenerate.mockRejectedValue(failure(400));
      expect((await failed()).error).toBe('A imagem do post não foi gerada. A IA de imagem não respondeu.');

      h.openaiImage.mockResolvedValue({ data: [] });
      h.geminiGenerate.mockResolvedValue({ candidates: [] });
      expect((await failed()).error).toBe('A imagem do post não foi gerada. A IA de imagem não respondeu.');
    });

    it('o texto vai junto, sem a marca, sem logo e sem chave', async () => {
      h.openaiImage.mockRejectedValue(failure(400));
      h.geminiGenerate.mockRejectedValue(failure(400));
      const res = await call({ topic: 'Tema', formato: FEED, brand: { nome: 'Acme', logo: LOGO } });
      expect(res.texto).toMatchObject({
        layout: 'cartao',
        titulo: 'Um **título** de teste',
        legenda: 'Legenda do post #teste',
        formato: FEED,
        itens: ['Item um', 'Item dois']
      });
      expect(res).not.toHaveProperty('brand');
      expect(res).not.toHaveProperty('bgImageUrl');
      const body = JSON.stringify(res);
      expect(body).not.toContain(LOGO);
      for (const key of ['teste-openai', 'teste-gemini', 'teste-claude']) expect(body).not.toContain(key);
    });

    it('arte com referências e foto de fundo falham: o mesmo erro, com o texto', async () => {
      h.pickReferences.mockResolvedValue(refs);
      h.generateArt.mockRejectedValue(failure(402));
      h.openaiImage.mockRejectedValue(failure(400));
      h.geminiGenerate.mockRejectedValue(failure(400));
      const res = await call({ topic: 'Tema', formato: FEED, modoArte: 'referencias', brand: { nome: 'Acme', logo: LOGO } });
      expect(res.imageError).toBe(true);
      expect(res.texto.legenda).toBe('Legenda do post #teste');
      expect(res.texto.modoAviso).toContain('A arte com referências não deu certo');
    });

    it('com imagem gerada, a resposta não tem campo de erro e o aviso continua vazio', async () => {
      h.openaiImage.mockRejectedValue(failure(400));
      h.geminiGenerate.mockResolvedValue(geminiImage());
      const res = await failed();
      expect(res).not.toHaveProperty('error');
      expect(res).not.toHaveProperty('imageError');
      expect(res.imageWarning).toBe('');
    });
  });
});

describe('G-06 arte completa com referências', () => {
  const body = { topic: 'Tema', formato: FEED, modoArte: 'referencias', brand: { nome: 'Acme', logo: LOGO } };

  it('com texto conferido, devolve a arte e envia o prompt completo ao Gemini', async () => {
    h.pickReferences.mockResolvedValue(refs);
    h.generateArt.mockResolvedValue({ dataUrl: 'data:image/png;base64,QVJURQ==', model: 'gemini-nano-banana-2.1' });
    h.readArtText.mockResolvedValue(artTexts);
    const res = await call(body);
    expect(res.modo).toBe('referencias');
    expect(res.modoAviso).toBe('');
    expect(res.artImageUrl).toBe('data:image/png;base64,QVJURQ==');
    expect(res.refsUsadas).toBe(2);
    expect(res.bgImageUrl).toBe('');
    expect(res.imageProvider).toBe('Gemini (arte completa, 2 referências)');
    expect(h.openaiImage).not.toHaveBeenCalled();
    expect(h.pickReferences).toHaveBeenCalledWith('feed');
    expect(h.generateArt.mock.calls[0][0]).toMatchSnapshot('pedido da arte ao Gemini');
    expect(res).toMatchSnapshot('resposta');
  });

  it('sem posts de exemplo, explica e volta ao template', async () => {
    h.pickReferences.mockResolvedValue(null);
    const res = await call(body);
    expect(res.modo).toBe('template');
    expect(res.artImageUrl).toBe('');
    expect(res.bgImageUrl).toBe('https://img.test/dalle.png');
    expect(res.modoAviso).toMatchSnapshot('aviso sem exemplos');
  });

  it('texto errado na arte volta ao template e diz o problema', async () => {
    h.pickReferences.mockResolvedValue(refs);
    h.generateArt.mockResolvedValue({ dataUrl: 'data:image/png;base64,QVJURQ==', model: 'm' });
    h.readArtText.mockResolvedValue(['Texto completamente diferente do pedido']);
    const res = await call(body);
    expect(res.modo).toBe('template');
    expect(res.modoAviso).toMatchSnapshot('aviso de texto errado');
  });

  it('se não der para conferir o texto, entrega a arte com um aviso', async () => {
    h.pickReferences.mockResolvedValue(refs);
    h.generateArt.mockResolvedValue({ dataUrl: 'data:image/png;base64,QVJURQ==', model: 'm' });
    h.readArtText.mockRejectedValue(new Error('leitura falhou'));
    const res = await call(body);
    expect(res.modo).toBe('referencias');
    expect(res.modoAviso).toMatchSnapshot('aviso sem conferência');
  });

  it('erro do Gemini sem créditos vira aviso e volta ao template', async () => {
    h.pickReferences.mockResolvedValue(refs);
    h.generateArt.mockRejectedValue(failure(402));
    const res = await call(body);
    expect(res.modo).toBe('template');
    expect(res.modoAviso).toMatchSnapshot('aviso 402 na arte');
  });
});

describe('G-07 posts recentes', () => {
  it('cita os posts recentes no system prompt', async () => {
    h.findRecent.mockResolvedValue([
      { layout: 'cartao', titulo: 'Título Recente A', imagePrompt: 'Cena A'.padEnd(200, '.') },
      { layout: 'tela-cheia', titulo: 'Título Recente B', imagePrompt: 'Cena B' }
    ]);
    await call({ topic: 'Tema', formato: FEED });
    const system = h.openaiChat.mock.calls[0][0].messages[0].content as string;
    expect(system).toContain('Título Recente A');
    expect(system).toContain('Título Recente B');
    expect(system).toMatchSnapshot('system prompt com recentes');
  });

  it('com o banco fora do ar, o post sai igual, sem os recentes', async () => {
    h.findRecent.mockRejectedValue(new Error('banco fora'));
    const res = await call({ topic: 'Tema', formato: FEED });
    expect(res.titulo).toBe(aiPost.titulo);
    expect(h.openaiChat.mock.calls[0][0].messages[0].content).not.toContain('Título Recente');
  });
});

describe('G-08 validação do pedido', () => {
  it.each([
    ['sem tema', {}, 'Informe um tema.'],
    ['tema só com espaços', { topic: '   ' }, 'Informe um tema.'],
    ['tema com mais de 500 caracteres', { topic: 'x'.repeat(501) }, 'O tema deve ter até 500 caracteres.'],
    ['modelo de IA inválido', { topic: 'Tema', provider: 'zzz', formato: FEED }, 'Modelo de IA inválido.'],
    ['formato inválido', { topic: 'Tema', formato: 'zzz' }, 'Formato inválido. Escolha uma rede e um formato da lista.'],
    ['formato ausente', { topic: 'Tema' }, 'Formato inválido. Escolha uma rede e um formato da lista.']
  ])('%s', async (_nome, body, message) => {
    expect(await call(body)).toEqual({ error: message });
    expect(h.openaiChat).not.toHaveBeenCalled();
  });

  it('corpo que não é um objeto JSON', async () => {
    const texto = await call('isto não é JSON');
    const lista = await call('[1, 2]');
    expect(texto).toMatchSnapshot('corpo inválido');
    expect(lista).toMatchSnapshot('corpo em lista');
    expect(h.openaiChat).not.toHaveBeenCalled();
  });

  it('corta objetivo e detalhes nos limites', async () => {
    await call({ topic: 'Tema', formato: FEED, objetivo: 'o'.repeat(400), detalhes: 'd'.repeat(700) });
    const userMessage = h.openaiChat.mock.calls[0][0].messages[1].content as string;
    expect(userMessage).toContain(`DIRECIONAMENTO: ${'o'.repeat(300)}.`);
    expect(userMessage).toContain(`DETALHES DO PEDIDO: ${'d'.repeat(600)}\n`);
  });
});
