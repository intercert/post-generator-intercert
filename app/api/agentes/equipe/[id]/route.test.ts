// GET /api/agentes/equipe/[id] com o banco simulado: só da empresa e do agente do pedido, sem segredo nos erros.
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
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET } from './route';

const SECRET = 'sk-chave-secreta-da-openai-' + 'x'.repeat(30);
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z'));
  process.env.OPENAI_API_KEY = SECRET;
  h.usage.mockReset().mockResolvedValue([
    { task: 'texto-post', provider: 'openai', model: 'gpt-4o-mini', inputTokens: 100, outputTokens: 50, costMicroUsd: 450, ms: 800, ok: true, createdAt: new Date('2026-12-17T14:00:00Z') },
    { task: 'texto-post', provider: 'openai', model: 'gpt-4o-mini', inputTokens: null, outputTokens: null, costMicroUsd: null, ms: 800, ok: false, createdAt: new Date('2026-12-17T13:00:00Z') }
  ]);
  h.tasks.mockReset().mockResolvedValue([
    { id: 't1', requestId: 'r1', agent: 'redator', kind: 'post', titulo: 'Post de Natal', estado: 'falhou', nota: `401 com a chave ${SECRET}`, createdAt: new Date('2026-12-17T12:00:00Z'), decididaEm: null },
    { id: 't2', requestId: null, agent: 'redator', kind: 'post', titulo: 'Post de Ano Novo', estado: 'recusada', nota: 'Tom formal demais', createdAt: new Date('2026-12-16T12:00:00Z'), decididaEm: new Date('2026-12-16T13:00:00Z') }
  ]);
  h.suggestions.mockReset().mockResolvedValue([]);
  h.settings.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.OPENAI_API_KEY;
});

describe('GET /api/agentes/equipe/[id]', () => {
  it('filtra pela empresa, pelo agente e pelo período', async () => {
    const res = await GET(new Request('http://x/api/agentes/equipe/redator?periodo=7d'), ctx('redator'));
    expect(res.status).toBe(200);
    expect(h.usage.mock.calls[0][0].where).toMatchObject({ workspaceId: 'workspace-teste', task: { in: ['texto-post', 'roteiro-video'] } });
    expect(h.tasks.mock.calls[0][0].where).toMatchObject({ workspaceId: 'workspace-teste', agent: 'redator' });
    expect(h.tasks.mock.calls[0][0].where.createdAt.gte.toISOString()).toBe('2026-12-11T03:00:00.000Z');
    expect(h.suggestions.mock.calls[0][0].where).toMatchObject({ workspaceId: 'workspace-teste', agent: 'redator' });
    expect(h.settings.mock.calls[0][0].where).toEqual({ workspaceId: 'workspace-teste', agent: 'redator' });
  });

  it('devolve cartão, tarefas, erros e custo por dia', async () => {
    const body = await (await GET(new Request('http://x/api/agentes/equipe/redator?periodo=7d'), ctx('redator'))).json();
    expect(body.agent).toMatchObject({ id: 'redator', calls: 2, failures: 1, costMicroUsd: 450 });
    expect(body.recentTasks.map((t: { id: string }) => t.id)).toEqual(['t1', 't2']);
    expect(body.recentTasks[1]).toMatchObject({ estado: 'recusada', nota: 'Tom formal demais', output: null });
    expect(body.recentErrors).toHaveLength(2);
    expect(body.costByDay).toHaveLength(7);
  });

  it('agente que não existe responde 404', async () => {
    const res = await GET(new Request('http://x/api/agentes/equipe/fantasma'), ctx('fantasma'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Agente não encontrado.' });
    expect(h.usage).not.toHaveBeenCalled();
  });

  it('nenhuma chave de API vaza, nem pela nota da tarefa que falhou', async () => {
    const text = await (await GET(new Request('http://x/api/agentes/equipe/redator'), ctx('redator'))).text();
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('chave-secreta');
    expect(text).not.toMatch(/Bearer|gpt-4o-mini/);
  });
});
