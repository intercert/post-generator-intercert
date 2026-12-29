import { describe, expect, it, vi } from 'vitest';
import { CrmLeadsError, getLeads } from './crm-lista';

const env = { CRM_API_URL: 'http://localhost/aut/', CRM_API_TOKEN: 'token-de-teste' };
const answer = (body: string, status = 200) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;
const failure = async (run: Promise<unknown>) => {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(CrmLeadsError);
    return error as CrmLeadsError;
  }
  throw new Error('deveria ter falhado');
};

describe('getLeads', () => {
  it('faz o GET com o token no cabeçalho e junta o caminho na base', async () => {
    const fetcher = answer('[]');
    await expect(getLeads({ ...env, CRM_API_URL: 'http://localhost/aut' }, fetcher)).resolves.toEqual([]);
    const [url, init] = vi.mocked(fetcher).mock.calls[0]!;
    expect(String(url)).toBe('http://localhost/aut/Api/leads');
    expect(init).toMatchObject({ method: 'GET', redirect: 'manual', headers: { Authorization: 'Bearer token-de-teste', Accept: 'application/json' } });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('mantém só os campos conhecidos, como texto, e descarta item sem idleads', async () => {
    const body = JSON.stringify([{ idleads: 7, nome: 'Ana', lead_ganho: 0, senha_hash: 'x', email: null }, { nome: 'sem id' }, 'lixo']);
    await expect(getLeads(env, answer(body))).resolves.toEqual([{ idleads: '7', nome: 'Ana', lead_ganho: '0' }]);
  });

  it('desfaz as entidades que o CRM grava nos textos', async () => {
    const body = JSON.stringify([{ idleads: 1, nome: 'D&#39;Avila &amp; Filhos', anotacoes: 'Ligou.&#13;&#10;Disse &#34;amanh&#xE3;&#34; &lt;cedo&gt; &desconhecida;' }]);
    await expect(getLeads(env, answer(body))).resolves.toEqual([{ idleads: '1', nome: "D'Avila & Filhos", anotacoes: 'Ligou.\nDisse "amanhã" <cedo> &desconhecida;' }]);
  });

  it.each([
    [401, 'token'],
    [405, 'metodo'],
    [500, 'status'],
    [302, 'status']
  ])('transforma o status %i em erro do tipo %s, sem o token na mensagem', async (status, kind) => {
    const error = await failure(getLeads(env, answer('{"erro":"x"}', status)));
    expect(error).toMatchObject({ kind, status: 502, upstreamStatus: status });
    expect(error.message).not.toContain('token-de-teste');
  });

  it.each(['<br />Warning', '{"leads":[]}'])('recusa a resposta %s', async (body) => {
    expect((await failure(getLeads(env, answer(body)))).kind).toBe('resposta');
  });

  it('avisa quando o CRM não responde, sem repetir o erro original', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('token-de-teste');
    }) as unknown as typeof fetch;
    const error = await failure(getLeads(env, fetcher));
    expect(error).toMatchObject({ kind: 'rede', status: 504 });
    expect(error.message).not.toContain('token-de-teste');
  });

  it.each([
    {},
    { CRM_API_URL: 'http://localhost/aut/' },
    { CRM_API_URL: 'http://crm.exemplo.com/', CRM_API_TOKEN: 't' },
    { CRM_API_URL: 'https://u:s@crm.exemplo.com/', CRM_API_TOKEN: 't' },
    { CRM_API_URL: 'nao-e-endereco', CRM_API_TOKEN: 't' }
  ])('não chama nada com a configuração %o', async (config) => {
    const fetcher = answer('[]');
    expect((await failure(getLeads(config, fetcher))).kind).toBe('configuracao');
    expect(fetcher).not.toHaveBeenCalled();
  });
});
