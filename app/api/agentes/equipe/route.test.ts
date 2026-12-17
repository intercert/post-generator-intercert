// GET /api/agentes/equipe com o banco simulado: só da empresa do pedido, por período, e nada de chave de API na resposta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ usage: vi.fn(), tasks: vi.fn(), suggestions: vi.fn(), settings: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    aiUsage: { findMany: h.usage },
    agentTask: { findMany: h.tasks },
    agentSuggestion: { findMany: h.suggestions },
    agentSetting: { findMany: h.settings }
  })
}));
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
  h.usage.mockReset().mockResolvedValue([
    { task: 'texto-post', provider: 'openai', model: 'gpt-4o-mini', inputTokens: 100, outputTokens: 50, costMicroUsd: 450, ms: 800, ok: true, createdAt: new Date('2026-12-17T14:00:00Z') },
    { task: 'imagem-post', provider: 'gemini', model: 'gemini-img', inputTokens: null, outputTokens: null, costMicroUsd: 39000, ms: 3000, ok: true, createdAt: new Date('2026-12-16T14:00:00Z') }
  ]);
  h.tasks.mockReset().mockResolvedValue([
    { agent: 'redator', estado: 'aprovada', createdAt: new Date('2026-12-17T10:00:00Z') },
    { agent: 'redator', estado: 'recusada', createdAt: new Date('2026-12-16T10:00:00Z') }
  ]);
  h.suggestions.mockReset().mockResolvedValue([{ agent: 'estrategista', status: 'aprovada', createdAt: new Date('2026-12-15T10:00:00Z') }]);
  h.settings.mockReset().mockResolvedValue([{ agent: 'revisor-de-marca', autonomia: 'pedir_so_o_importante', ativo: true }]);
});

afterEach(() => {
  vi.useRealTimers();
  for (const k of ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'TOKEN_ENCRYPTION_KEY']) delete process.env[k];
});

describe('GET /api/agentes/equipe', () => {
  it('filtra tudo pela empresa do pedido e pelo início do período', async () => {
    const res = await GET(new Request('http://x/api/agentes/equipe?periodo=7d'));
    expect(res.status).toBe(200);
    for (const mock of [h.usage, h.tasks, h.suggestions]) {
      const where = mock.mock.calls[0][0].where;
      expect(where.workspaceId).toBe('workspace-teste');
      expect(where.createdAt.gte.toISOString()).toBe('2026-12-11T03:00:00.000Z');
    }
    expect(h.settings.mock.calls[0][0].where).toEqual({ workspaceId: 'workspace-teste' });
  });

  it('devolve um cartão por agente com custo, tarefas e autonomia', async () => {
    const body = await (await GET(new Request('http://x/api/agentes/equipe?periodo=30d'))).json();
    expect(body.period).toBe('30d');
    expect(body.agents).toHaveLength(6);
    const by = (id: string) => body.agents.find((a: { id: string }) => a.id === id);
    expect(by('redator')).toMatchObject({ calls: 1, costMicroUsd: 450, approved: 1, refused: 1, refusalRate: null });
    expect(by('diretor-de-arte').costMicroUsd).toBe(39000);
    expect(by('revisor-de-marca').autonomia).toBe('pedir_so_o_importante');
    expect(by('estrategista').suggestions).toMatchObject({ aprovadas: 1 });
    expect(body.totals.costMicroUsd).toBe(39450);
    expect(body.mostExpensive).toEqual({ agent: 'diretor-de-arte', costMicroUsd: 39000 });
  });

  it('período inválido vira 30 dias', async () => {
    const body = await (await GET(new Request('http://x/api/agentes/equipe?periodo=ontem'))).json();
    expect(body.period).toBe('30d');
  });

  it('nenhuma chave de API, segredo nem linha individual vaza na resposta', async () => {
    const text = await (await GET(new Request('http://x/api/agentes/equipe'))).text();
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('segredo-de-cifra');
    expect(text).not.toMatch(/sk-|AIza|Bearer/);
    expect(text).not.toContain('gpt-4o-mini');
    expect(text).not.toContain('inputTokens');
  });

  it('banco fora do ar vira erro JSON, não exceção', async () => {
    h.usage.mockRejectedValue(new Error('boom'));
    const res = await GET(new Request('http://x/api/agentes/equipe'));
    expect(res.status).toBeGreaterThanOrEqual(500);
    expect(await res.json()).toHaveProperty('error');
  });
});
