import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { metaProvider } from '@/lib/publishing/instagram-meta';

const TOKEN = 'EAAa-token-de-teste-' + 'y'.repeat(40);
const ID = '17841400000000001';

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('deveria ter falhado');
}

describe('provedor do Instagram pela Meta', () => {
  it('confirma a conta e devolve o perfil', async () => {
    const fetchImpl = reply(200, { id: ID, username: 'intercertsolucoes' });
    await expect(metaProvider(fetchImpl as unknown as typeof fetch).verificarConta(TOKEN, ID)).resolves.toEqual({
      igUserId: ID,
      username: 'intercertsolucoes'
    });
    const url = String((fetchImpl.mock.calls[0] as unknown[])[0]);
    expect(url).toContain(`graph.facebook.com/${ID}`);
    expect(url).toContain('fields=id%2Cusername');
  });

  it('recusa quando a Meta devolve outra conta (E01-REQ-03)', async () => {
    const error = await failure(metaProvider(reply(200, { id: '999', username: 'outra' }) as unknown as typeof fetch).verificarConta(TOKEN, ID));
    expect(error.status).toBe(400);
    expect(error.message).toContain('outra conta');
  });

  it('mostra o motivo quando a Meta recusa o token, sem repetir o token (E01-REQ-04)', async () => {
    const body = { error: { message: `Invalid OAuth access token ${TOKEN}`, code: 190 } };
    const error = await failure(metaProvider(reply(400, body) as unknown as typeof fetch).verificarConta(TOKEN, ID));
    expect(error.status).toBe(400);
    expect(error.message).toContain('código 190');
    expect(error.message).toContain('vencido');
    expect(error.message).not.toContain(TOKEN);
  });

  it('trata uma falha de rede como 502, sem o token', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error(`falhou ${TOKEN}`);
    });
    const error = await failure(metaProvider(fetchImpl as unknown as typeof fetch).verificarConta(TOKEN, ID));
    expect(error.status).toBe(502);
    expect(error.message).not.toContain(TOKEN);
  });

  it('trata uma resposta sem JSON como 502', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html>erro</html>', { status: 200 }));
    expect((await failure(metaProvider(fetchImpl as unknown as typeof fetch).verificarConta(TOKEN, ID))).status).toBe(502);
  });

  it('E02-REQ-09: lê a cota usada e o total', async () => {
    const fetchImpl = reply(200, { data: [{ quota_usage: 3, config: { quota_total: 100, quota_duration: 86400 } }] });
    await expect(metaProvider(fetchImpl as unknown as typeof fetch).lerLimite(TOKEN, ID)).resolves.toEqual({ usado: 3, total: 100 });
    expect(String((fetchImpl.mock.calls[0] as unknown[])[0])).toContain('content_publishing_limit');
  });

  it('limite em formato inesperado vira 502', async () => {
    const error = await failure(metaProvider(reply(200, { data: [] }) as unknown as typeof fetch).lerLimite(TOKEN, ID));
    expect(error.status).toBe(502);
  });

  it('E02-REQ-03: cria o contêiner com a URL e a legenda no corpo, e o token só no corpo', async () => {
    const fetchImpl = reply(200, { id: 'cont-1' });
    const result = await metaProvider(fetchImpl as unknown as typeof fetch).criarConteiner(TOKEN, ID, {
      imageUrl: 'https://painel.exemplo.com/api/public/media/p1/123-abc',
      legenda: 'Olá, mundo',
      story: false
    });
    expect(result).toEqual({ creationId: 'cont-1' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe(`/${ID}/media`);
    expect(String(url)).not.toContain(TOKEN);
    const body = init.body as URLSearchParams;
    expect(init.method).toBe('POST');
    expect(body.get('image_url')).toContain('/api/public/media/p1/');
    expect(body.get('caption')).toBe('Olá, mundo');
    expect(body.get('access_token')).toBe(TOKEN);
  });

  it('lê a situação do contêiner e recusa uma desconhecida', async () => {
    await expect(
      metaProvider(reply(200, { status_code: 'FINISHED' }) as unknown as typeof fetch).statusConteiner(TOKEN, 'cont-1')
    ).resolves.toEqual({ status: 'FINISHED', detalhe: undefined });
    const error = await failure(metaProvider(reply(200, { status_code: 'ESTRANHO' }) as unknown as typeof fetch).statusConteiner(TOKEN, 'cont-1'));
    expect(error.status).toBe(502);
  });

  it('E02-REQ-03: publica o contêiner pelo creation_id e devolve o id da mídia', async () => {
    const fetchImpl = reply(200, { id: 'media-9' });
    await expect(metaProvider(fetchImpl as unknown as typeof fetch).publicarConteiner(TOKEN, ID, 'cont-1')).resolves.toEqual({ mediaId: 'media-9' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe(`/${ID}/media_publish`);
    expect((init.body as URLSearchParams).get('creation_id')).toBe('cont-1');
  });

  it('E02-REQ-07: a Meta recusa a publicação e o motivo sobe, sem o token', async () => {
    const body = { error: { message: `Falha com ${TOKEN}`, code: 9004, error_subcode: 2207052 } };
    const error = await failure(metaProvider(reply(400, body) as unknown as typeof fetch).criarConteiner(TOKEN, ID, { imageUrl: 'https://x/y', legenda: '', story: false }));
    expect(error.status).toBe(400);
    expect(error.message).toContain('código 9004');
    expect(error.message).not.toContain(TOKEN);
  });

  describe('insights de um post (E03-REQ-01, E03-REQ-04, E03-REQ-07)', () => {
    const MEDIA = '17900000000000001';
    const item = (name: string, value?: unknown) => ({ name, period: 'lifetime', values: value === undefined ? [] : [{ value }], id: `${MEDIA}/insights/${name}/lifetime` });
    const all = (over: Record<string, unknown> = {}) =>
      ['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'].map((name) => item(name, name in over ? over[name] : 10));

    it('pede as seis métricas de uma vez, sem period, e devolve os números', async () => {
      const fetchImpl = reply(200, { data: all({ reach: 120, saved: 7 }) });
      const result = await metaProvider(fetchImpl as unknown as typeof fetch).lerInsights(TOKEN, MEDIA);
      expect(result.aviso).toBeUndefined();
      expect(result.valores).toMatchObject({ reach: 120, saved: 7, shares: 10, likes: 10, comments: 10, total_interactions: 10 });
      const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
      expect(init.method).toBe('GET');
      expect(url.pathname).toBe(`/${MEDIA}/insights`);
      expect(url.searchParams.get('metric')).toBe('reach,saved,shares,likes,comments,total_interactions');
      expect(url.searchParams.has('period')).toBe(false);
      expect(url.searchParams.get('access_token')).toBe(TOKEN);
    });

    it('zero verdadeiro continua zero; métrica ausente, sem valor ou não numérica vira nula', async () => {
      const data = [item('reach', 0), item('saved', 0), item('shares'), item('likes', 'muitas'), item('comments', null)];
      const { valores } = await metaProvider(reply(200, { data }) as unknown as typeof fetch).lerInsights(TOKEN, MEDIA);
      expect(valores).toEqual({ reach: 0, saved: 0, shares: null, likes: null, comments: null, total_interactions: null });
    });

    it('lista vazia ou sem data: tudo nulo, sem erro', async () => {
      for (const body of [{ data: [] }, {}]) {
        const { valores } = await metaProvider(reply(200, body) as unknown as typeof fetch).lerInsights(TOKEN, MEDIA);
        expect(Object.values(valores).every((v) => v === null)).toBe(true);
      }
    });

    it('ignora métrica que não foi pedida', async () => {
      const { valores } = await metaProvider(reply(200, { data: [item('impressions', 99), item('reach', 5)] }) as unknown as typeof fetch).lerInsights(TOKEN, MEDIA);
      expect(valores.reach).toBe(5);
      expect(Object.keys(valores)).not.toContain('impressions');
    });

    it('lote recusado: tenta uma a uma e avisa o que faltou', async () => {
      const fetchImpl = vi.fn(async (input: URL | string) => {
        const metric = new URL(String(input)).searchParams.get('metric') ?? '';
        if (metric.includes(',') || metric === 'saved' || metric === 'shares') {
          return new Response(JSON.stringify({ error: { message: 'metric not supported', code: 100, error_subcode: 33 } }), { status: 400 });
        }
        return new Response(JSON.stringify({ data: [item(metric, 4)] }), { status: 200 });
      });
      const result = await metaProvider(fetchImpl as unknown as typeof fetch).lerInsights(TOKEN, MEDIA);
      expect(result.valores).toEqual({ reach: 4, saved: null, shares: null, likes: 4, comments: 4, total_interactions: 4 });
      expect(result.aviso).toBe('Parte dos números não veio da Meta: salvamentos, compartilhamentos.');
      expect(fetchImpl).toHaveBeenCalledTimes(7);
    });

    it('lote e todas as métricas recusadas: falha com o motivo do lote', async () => {
      const body = { error: { message: 'Unsupported get request', code: 100 } };
      const error = await failure(metaProvider(reply(400, body) as unknown as typeof fetch).lerInsights(TOKEN, MEDIA));
      expect(error.status).toBe(400);
      expect(error.message).toContain('código 100');
    });

    it('token inválido ou sem permissão: falha logo, sem tentar uma a uma, e sem repetir o token', async () => {
      for (const code of [190, 10, 200, 102]) {
        const fetchImpl = reply(400, { error: { message: `Sem permissão ${TOKEN}`, code } });
        const error = await failure(metaProvider(fetchImpl as unknown as typeof fetch).lerInsights(TOKEN, MEDIA));
        expect(error.status, String(code)).toBe(400);
        expect(error.message).toContain(`código ${code}`);
        expect(error.message).not.toContain(TOKEN);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
      }
    });

    it('rede fora do ar: 502 direto, sem tentar uma a uma', async () => {
      const fetchImpl = vi.fn(async () => {
        throw new Error('ECONNRESET');
      });
      const error = await failure(metaProvider(fetchImpl as unknown as typeof fetch).lerInsights(TOKEN, MEDIA));
      expect(error.status).toBe(502);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    });
  });
});

