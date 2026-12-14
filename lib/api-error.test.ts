import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorResponse, jsonBody } from '@/lib/api-error';

const post = (body: string) => new Request('http://localhost/api/x', { method: 'POST', body });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('E-07 jsonBody', () => {
  it('devolve o objeto quando o corpo é um JSON de objeto', async () => {
    expect(await jsonBody(post('{"topic":"Natal","n":2}'))).toEqual({ topic: 'Natal', n: 2 });
    expect(await jsonBody(post('{}'))).toEqual({});
  });

  it.each([
    ['lista', '[]'],
    ['null', 'null'],
    ['número', '5'],
    ['texto JSON', '"oi"'],
    ['texto que não é JSON', 'isso não é json'],
    ['corpo vazio', '']
  ])('rejeita %s com ApiError 400', async (_nome, corpo) => {
    const erro = await jsonBody(post(corpo)).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ApiError);
    expect(erro).toMatchObject({ status: 400, message: 'Corpo da requisição inválido. Envie um JSON.' });
  });
});

describe('E-08 errorResponse', () => {
  it('ApiError mantém a mensagem e o status, sem registrar no log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = errorResponse(new ApiError('Esse dia já tem um post nessa posição.', 409), '/api/calendar');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'Esse dia já tem um post nessa posição.' });
    expect(log).not.toHaveBeenCalled();
  });

  it('erro inesperado vira 500 genérico e o detalhe vai para o log com a tag da rota', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const causa = new Error('segredo interno');
    const res = errorResponse(causa, '/api/generate');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Erro interno no servidor.' });
    expect(log).toHaveBeenCalledWith('Erro na rota /api/generate:', causa);
  });

  it('valores que não são Error também viram 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(errorResponse('falhou', '/api/analyze').status).toBe(500);
    expect(errorResponse(undefined, '/api/analyze').status).toBe(500);
  });
});
