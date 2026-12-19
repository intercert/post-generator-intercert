// Rotas /api/pesquisas com banco, busca e IA simulados: sem rede, sem banco e sem chave.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResearchRepo } from '@/lib/research/repo';

const h = vi.hoisted(() => ({ ws: 'ws-a', repo: null as unknown as ResearchRepo, searches: 0 }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.ws }));
vi.mock('@/lib/ai/complete', () => ({ completeText: async () => ({ text: '{"titulo":"Mercado","resumo":"Resumo"}', provider: 'gemini', model: 'm' }) }));
vi.mock('@/lib/research/server', () => ({
  researchRepo: () => h.repo,
  researchProvider: () => 'gemini',
  researchSearch: async () => {
    h.searches++;
    return { text: 'apurado [1]', sources: [{ n: 1, titulo: 'x', url: 'https://x.com/' }], provider: 'gemini', model: 'm', inputTokens: 1, outputTokens: 1, searches: 1 };
  },
  loadResearchContext: async () => ({ brand: (await import('@/lib/brand')).DEFAULT_BRAND, memoria: '' })
}));

import { DELETE, GET as getOne } from '@/app/api/pesquisas/[id]/route';
import { GET as list, POST } from '@/app/api/pesquisas/route';
import { memoryResearchRepo } from '@/lib/research/repo';

const post = async (body: unknown) => JSON.parse(await (await POST(new Request('http://localhost/api/pesquisas', { method: 'POST', body: JSON.stringify(body) }))).text());
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = () => new Request('http://localhost/x');

beforeEach(() => {
  h.ws = 'ws-a';
  h.repo = memoryResearchRepo();
  h.searches = 0;
});

describe('/api/pesquisas', () => {
  it('cria, lista, lê e apaga', async () => {
    const { pesquisa } = await post({ pergunta: 'certificado digital' });
    expect(pesquisa).toMatchObject({ titulo: 'Mercado', fontes: [{ n: 1, url: 'https://x.com/' }] });
    expect((await (await list()).json()).pesquisas).toEqual([expect.objectContaining({ id: pesquisa.id, fontes: 1 })]);
    expect((await (await getOne(req(), ctx(pesquisa.id))).json()).pesquisa.id).toBe(pesquisa.id);
    expect(await (await DELETE(req(), ctx(pesquisa.id))).json()).toEqual({ ok: true });
    expect((await getOne(req(), ctx(pesquisa.id))).status).toBe(404);
  });

  it('outra empresa não vê nem apaga (404)', async () => {
    const { pesquisa } = await post({ pergunta: 'mercado' });
    h.ws = 'ws-b';
    expect((await (await list()).json()).pesquisas).toEqual([]);
    expect((await getOne(req(), ctx(pesquisa.id))).status).toBe(404);
    expect((await DELETE(req(), ctx(pesquisa.id))).status).toBe(404);
  });

  it('pedido vazio vem como erro no corpo, sem buscar', async () => {
    expect((await post({})).error).toContain('pesquisar');
    expect(h.searches).toBe(0);
  });
});
