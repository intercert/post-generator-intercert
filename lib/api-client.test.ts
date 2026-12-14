import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';

const PROXY = 'O servidor demorou demais para responder e a conexão foi cortada. Tente de novo; se continuar, avise quem cuida do servidor.';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const text = (body: string, status: number) => new Response(body, { status });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('C-01..C-03 errorFrom', () => {
  it('devolve a mensagem do corpo { error }, seja qual for o status', async () => {
    expect(await errorFrom(json({ error: 'Informe um tema.' }, 400), 'x')).toBe('Informe um tema.');
    expect(await errorFrom(json({ error: 'Banco fora do ar.' }, 503), 'x')).toBe('Banco fora do ar.');
  });

  it.each([502, 503, 504])('com status %i e sem mensagem do app, devolve o texto do proxy', async (status) => {
    expect(await errorFrom(text('<html>Bad Gateway</html>', status), 'x')).toBe(PROXY);
    expect(await errorFrom(json({ outro: 1 }, status), 'x')).toBe(PROXY);
    expect(await errorFrom(json({ error: 42 }, status), 'x')).toBe(PROXY);
  });

  it('com outros status e sem mensagem do app, devolve o fallback', async () => {
    expect(await errorFrom(text('falhou', 500), 'Não foi possível gerar.')).toBe('Não foi possível gerar.');
    expect(await errorFrom(json({ error: 42 }, 400), 'Não foi possível gerar.')).toBe('Não foi possível gerar.');
    expect(await errorFrom(json(null, 404), 'fb')).toBe('fb');
  });
});

describe('C-04..C-06 readKeepAliveJson', () => {
  it('devolve o objeto quando não há erro no corpo', async () => {
    expect(await readKeepAliveJson(json({ titulo: 'Natal', itens: [1] }), 'fb')).toEqual({ titulo: 'Natal', itens: [1] });
  });

  it('lança a mensagem quando o corpo traz { error }, mesmo com status 200 (keep-alive)', async () => {
    await expect(readKeepAliveJson(json({ error: 'Os modelos de IA não conseguiram gerar o texto.' }), 'fb')).rejects.toThrow(
      'Os modelos de IA não conseguiram gerar o texto.'
    );
  });

  it('lança o fallback quando o JSON não é um objeto', async () => {
    for (const corpo of [null, 5, 'oi']) {
      await expect(readKeepAliveJson(json(corpo), 'Não foi possível analisar.')).rejects.toThrow('Não foi possível analisar.');
    }
  });

  it('corpo que não é JSON rejeita com o SyntaxError de hoje (não vira o fallback)', async () => {
    const erro = await readKeepAliveJson(text('resposta cortada', 200), 'fb').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(SyntaxError);
  });

  it('listas passam: só { error } e valores que não são objeto são tratados', async () => {
    expect(await readKeepAliveJson(json([1, 2]), 'fb')).toEqual([1, 2]);
  });
});

describe('C-07 apiJson', () => {
  const stubFetch = (impl: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(impl));

  it('devolve o JSON quando a resposta é ok', async () => {
    stubFetch(async () => json({ ok: true }));
    expect(await apiJson('/api/x')).toEqual({ ok: true });
  });

  it('usa a mensagem do corpo quando a resposta não é ok', async () => {
    stubFetch(async () => json({ error: 'Data inválida.' }, 400));
    await expect(apiJson('/api/x')).rejects.toThrow('Data inválida.');
  });

  it('sem JSON no erro, usa a mensagem genérica (sem texto de proxy)', async () => {
    stubFetch(async () => text('<html>Bad Gateway</html>', 502));
    await expect(apiJson('/api/x')).rejects.toThrow('O servidor não conseguiu concluir o pedido.');
  });

  it('rede caída vira mensagem em português', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(apiJson('/api/x')).rejects.toThrow('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  });

  it('pedido abortado relança o erro original', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('Aborted', 'AbortError');
    stubFetch(async () => {
      throw abort;
    });
    await expect(apiJson('/api/x', { signal: controller.signal })).rejects.toBe(abort);
  });

  it('jsonRequest monta método, cabeçalho e corpo', () => {
    expect(jsonRequest('POST', { a: 1 })).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":1}'
    });
    expect(jsonRequest('DELETE').body).toBeUndefined();
  });
});
