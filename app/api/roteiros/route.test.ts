// Rotas /api/roteiros com banco e IA simulados: sem rede, sem banco e sem chave.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VideoRepo } from '@/lib/video/repo';

const h = vi.hoisted(() => ({ ws: 'ws-a', repo: null as unknown as VideoRepo, asked: [] as unknown[], provider: 'gemini' as 'gemini' | null }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.ws }));
vi.mock('@/lib/ai/complete', () => ({
  completeText: async (args: unknown) => {
    h.asked.push(args);
    return { text: 'sem json', provider: 'gemini', model: 'm' };
  }
}));
vi.mock('@/lib/video/server', () => ({
  videoRepo: () => h.repo,
  videoProvider: () => h.provider,
  loadVideoContext: async () => ({ brand: (await import('@/lib/brand')).DEFAULT_BRAND, memoria: '' })
}));

import { DELETE, GET as getOne } from '@/app/api/roteiros/[id]/route';
import { GET as list, POST } from '@/app/api/roteiros/route';
import { memoryVideoRepo } from '@/lib/video/repo';

const post = async (body: unknown) => JSON.parse(await (await POST(new Request('http://localhost/api/roteiros', { method: 'POST', body: JSON.stringify(body) }))).text());
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = () => new Request('http://localhost/x');

beforeEach(() => {
  h.ws = 'ws-a';
  h.repo = memoryVideoRepo();
  h.asked = [];
  h.provider = null;
});

describe('/api/roteiros', () => {
  it('com IA que só devolve lixo, pede a correção uma vez, responde erro e não salva nada', async () => {
    h.provider = 'gemini';
    expect((await post({ pedido: 'Vídeo da empresa' })).error).toContain('não passou na conferência');
    expect(h.asked).toHaveLength(2);
    expect((await (await list()).json()).roteiros).toEqual([]);
  });

  it('cria (modelo quando não há IA), lista, lê e apaga', async () => {
    const { roteiro } = await post({ pedido: 'Renovar o certificado', duracao: 15 });
    expect(roteiro).toMatchObject({ origem: 'modelo', duracao: 15, briefing: { pedido: 'Renovar o certificado', duracao: 15 } });
    expect(h.asked).toHaveLength(0);

    expect((await (await list()).json()).roteiros).toEqual([expect.objectContaining({ id: roteiro.id })]);
    expect((await (await getOne(req(), ctx(roteiro.id))).json()).roteiro.id).toBe(roteiro.id);
    expect(await (await DELETE(req(), ctx(roteiro.id))).json()).toEqual({ ok: true });
    expect((await getOne(req(), ctx(roteiro.id))).status).toBe(404);
  });

  it('outra empresa não vê nem apaga (404)', async () => {
    const { roteiro } = await post({ pedido: 'Vídeo da empresa' });
    h.ws = 'ws-b';
    expect((await (await list()).json()).roteiros).toEqual([]);
    expect((await getOne(req(), ctx(roteiro.id))).status).toBe(404);
    expect((await DELETE(req(), ctx(roteiro.id))).status).toBe(404);
  });

  it('pedido vazio vem como erro no corpo, sem chamar a IA', async () => {
    expect((await post({})).error).toContain('Diga que vídeo');
    expect(h.asked).toHaveLength(0);
  });
});
