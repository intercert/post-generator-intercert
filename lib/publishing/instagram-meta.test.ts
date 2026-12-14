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
      legenda: 'Olá, mundo'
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
    const error = await failure(metaProvider(reply(400, body) as unknown as typeof fetch).criarConteiner(TOKEN, ID, { imageUrl: 'https://x/y', legenda: '' }));
    expect(error.status).toBe(400);
    expect(error.message).toContain('código 9004');
    expect(error.message).not.toContain(TOKEN);
  });
});
