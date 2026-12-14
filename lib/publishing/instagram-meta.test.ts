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
});
