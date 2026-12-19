// Rotas /api/estrategias com banco e IA simulados: sem rede, sem banco e sem chave.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StrategyRepo } from '@/lib/strategy/repo';

const h = vi.hoisted(() => ({ ws: 'ws-a', repo: null as unknown as StrategyRepo, asked: [] as unknown[] }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.ws }));
vi.mock('@/lib/ai/complete', () => ({
  completeText: async (args: unknown) => {
    h.asked.push(args);
    return { text: 'sem json', provider: 'gemini', model: 'm' };
  }
}));
vi.mock('@/lib/strategy/server', () => ({
  strategyRepo: () => h.repo,
  strategyProvider: () => 'gemini',
  loadStrategyContext: async () => ({ brand: (await import('@/lib/brand')).DEFAULT_BRAND, memoria: '' })
}));

import { DELETE, GET as getOne } from '@/app/api/estrategias/[id]/route';
import { GET as list, POST } from '@/app/api/estrategias/route';
import { memoryStrategyRepo } from '@/lib/strategy/repo';

const post = async (body: unknown) => JSON.parse(await (await POST(new Request('http://localhost/api/estrategias', { method: 'POST', body: JSON.stringify(body) }))).text());
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = () => new Request('http://localhost/x');

beforeEach(() => {
  h.ws = 'ws-a';
  h.repo = memoryStrategyRepo();
  h.asked = [];
});

describe('/api/estrategias', () => {
  it('cria (modelo quando a IA vem inválida), lista, lê e apaga', async () => {
    const { estrategia } = await post({ intencao: 'Renovar o certificado' });
    expect(estrategia).toMatchObject({ origem: 'modelo', briefing: { intencao: 'Renovar o certificado' } });
    expect(estrategia.camadas[0].tipo).toBe('base');
    expect(h.asked).toHaveLength(1);

    expect((await (await list()).json()).estrategias).toEqual([expect.objectContaining({ id: estrategia.id })]);
    expect((await (await getOne(req(), ctx(estrategia.id))).json()).estrategia.id).toBe(estrategia.id);
    expect(await (await DELETE(req(), ctx(estrategia.id))).json()).toEqual({ ok: true });
    expect((await getOne(req(), ctx(estrategia.id))).status).toBe(404);
  });

  it('outra empresa não vê nem apaga (404)', async () => {
    const { estrategia } = await post({ intencao: 'Vender mais' });
    h.ws = 'ws-b';
    expect((await (await list()).json()).estrategias).toEqual([]);
    expect((await getOne(req(), ctx(estrategia.id))).status).toBe(404);
    expect((await DELETE(req(), ctx(estrategia.id))).status).toBe(404);
  });

  it('pedido sem intenção vem como erro no corpo, sem chamar a IA', async () => {
    expect((await post({})).error).toContain('Diga o que você quer');
    expect(h.asked).toHaveLength(0);
  });
});
