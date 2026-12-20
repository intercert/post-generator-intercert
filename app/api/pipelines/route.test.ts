// Rotas /api/pipelines com banco e IA simulados: sem rede, sem banco e sem chave.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PipelineRepo } from '@/lib/pipeline/repo';
import type { StrategyRepo } from '@/lib/strategy/repo';

const h = vi.hoisted(() => ({ ws: 'ws-a', repo: null as unknown as PipelineRepo, strategies: null as unknown as StrategyRepo }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.ws }));
vi.mock('@/lib/ai/complete', () => ({ completeText: async () => ({ text: 'sem json', provider: 'gemini', model: 'm' }) }));
vi.mock('@/lib/strategy/server', () => ({
  strategyRepo: () => h.strategies,
  strategyProvider: () => 'gemini',
  loadStrategyContext: async () => ({ brand: (await import('@/lib/brand')).DEFAULT_BRAND, memoria: '', ficha: '' })
}));
vi.mock('@/lib/pipeline/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/pipeline/server')>()), pipelineRepo: () => h.repo }));

import { POST as analyze } from '@/app/api/pipelines/[id]/analisar/route';
import { DELETE, GET as getOne, PATCH } from '@/app/api/pipelines/[id]/route';
import { GET as list, POST } from '@/app/api/pipelines/route';
import { memoryPipelineRepo } from '@/lib/pipeline/repo';
import { planDeterministic } from '@/lib/strategy/fallback';
import { memoryStrategyRepo } from '@/lib/strategy/repo';

const request = (body?: unknown) => new Request('http://localhost/x', body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const IMAGE = 'data:image/png;base64,AAAA';

async function create() {
  const briefing = { intencao: 'Renovar o certificado' };
  const { id } = await h.strategies.create(h.ws, { briefing, plan: planDeterministic(briefing), origem: 'modelo' });
  return (await (await POST(request({ estrategiaId: id }))).json()).pipeline;
}

beforeEach(() => {
  h.ws = 'ws-a';
  h.strategies = memoryStrategyRepo();
  h.repo = memoryPipelineRepo(
    [{ id: 'pub', workspaceId: 'ws-a' }],
    [{ workspaceId: 'ws-a', publicationId: 'pub', collectedAt: new Date(0), ok: true, reach: 500, saved: null, likes: 3, comments: 0 }]
  );
});

describe('/api/pipelines', () => {
  it('cria, edita, liga a publicação, analisa, aplica e apaga', async () => {
    const { id } = await create();
    const patch = async (body: unknown) => (await (await PATCH(request(body), ctx(id))).json()).pipeline;

    expect((await patch({ imagem: { imagem: IMAGE } })).imagem.imagem).toBe(IMAGE);
    expect((await (await list()).json()).pipelines[0].imagem.imagem).toBeNull();
    expect((await (await getOne(request(), ctx(id))).json()).pipeline.imagem.imagem).toBe(IMAGE);

    expect((await patch({ publicacaoId: 'pub', resultado: { contatos: 0 } })).metricas).toMatchObject({ alcance: 500, salvamentos: null });
    const { pipeline } = JSON.parse(await (await analyze(request({}), ctx(id))).text());
    expect(pipeline.analise.situacao).toBe('precisa-ajuste');
    expect(pipeline.postagem.cta).toBe('Fale com a gente');
    expect((await patch({ aplicarSugestao: true })).postagem.cta).toBe(pipeline.analise.sugestao.valor);

    expect(await (await DELETE(request(), ctx(id))).json()).toEqual({ ok: true });
    expect((await getOne(request(), ctx(id))).status).toBe(404);
  });

  it('nada de outra empresa: estratégia, pipeline nem publicação', async () => {
    const { id, estrategiaId } = await create();
    h.ws = 'ws-b';
    expect((await POST(request({ estrategiaId }))).status).toBe(404);
    expect((await (await list()).json()).pipelines).toEqual([]);
    expect((await getOne(request(), ctx(id))).status).toBe(404);
    expect((await PATCH(request({ postagem: { cta: 'x' } }), ctx(id))).status).toBe(404);
    expect((await DELETE(request(), ctx(id))).status).toBe(404);
    expect(JSON.parse(await (await analyze(request({}), ctx(id))).text()).error).toContain('não encontrado');

    const own = await create();
    expect((await PATCH(request({ publicacaoId: 'pub' }), ctx(own.id))).status).toBe(404);
  });
});
