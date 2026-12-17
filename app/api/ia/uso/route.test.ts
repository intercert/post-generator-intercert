// GET /api/ia/uso com o banco simulado: só da empresa do pedido, só totais, e nada de chave de API na resposta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: 'workspace-teste' }) }, aiUsage: { findMany: h.findMany } }) }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET } from './route';

const SECRET = 'sk-chave-secreta-da-openai-' + 'x'.repeat(30);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z'));
  process.env.OPENAI_API_KEY = SECRET;
  process.env.ANTHROPIC_API_KEY = 'ant-' + SECRET;
  process.env.GEMINI_API_KEY = 'gem-' + SECRET;
  process.env.TOKEN_ENCRYPTION_KEY = 'segredo-de-cifra';
  h.findMany.mockReset().mockResolvedValue([
    { task: 'texto-post', provider: 'openai', model: 'gpt-4o-mini', inputTokens: 100, outputTokens: 50, costMicroUsd: 45, ms: 800, ok: true, createdAt: new Date('2026-12-17T14:00:00Z') }
  ]);
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.TOKEN_ENCRYPTION_KEY;
  delete process.env.AI_DAILY_LIMIT_USD;
});

describe('GET /api/ia/uso', () => {
  it('filtra pela empresa do pedido e pelo início do período', async () => {
    const res = await GET(new Request('http://x/api/ia/uso?periodo=7d'));
    expect(res.status).toBe(200);
    const where = h.findMany.mock.calls[0][0].where;
    expect(where.workspaceId).toBe('workspace-teste');
    expect(where.createdAt.gte.toISOString()).toBe('2026-12-11T03:00:00.000Z');
    const body = await res.json();
    expect(body.period).toBe('7d');
    expect(body.totals.calls).toBe(1);
    expect(body.byTask[0].key).toBe('texto-post');
  });

  it('período inválido vira 30 dias', async () => {
    const body = await (await GET(new Request('http://x/api/ia/uso?periodo=ontem'))).json();
    expect(body.period).toBe('30d');
  });

  it('mostra o teto do ambiente', async () => {
    process.env.AI_DAILY_LIMIT_USD = '2,5';
    const body = await (await GET(new Request('http://x/api/ia/uso'))).json();
    expect(body.today.limitUsd).toBe(2.5);
  });

  it('nenhuma chave de API, segredo nem dado de linha vaza na resposta', async () => {
    const text = await (await GET(new Request('http://x/api/ia/uso'))).text();
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('segredo-de-cifra');
    expect(text).not.toMatch(/sk-|api[_-]?key/i);
    expect(text).not.toContain('workspace-teste');
  });
});
