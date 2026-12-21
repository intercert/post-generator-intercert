// Testes da rota /api/agentes/arte com o banco e a IA de imagem simulados: sem rede, sem banco e sem chave de verdade.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtGenerator } from '@/lib/agents/art-director';
import type { MemoryArtRepo } from '@/lib/agents/art-test-repo';

const SECRET = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);

const h = vi.hoisted(() => ({
  state: {
    repo: null as unknown as MemoryArtRepo,
    hasImageAi: true,
    generate: null as unknown as ArtGenerator,
    budgetError: null as null | { message: string; status: number },
    generated: 0
  }
}));

// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: 'ws-1' }) } }) }));
vi.mock('@/lib/agents/art-server', async () => {
  const { ApiError } = await import('@/lib/api-error');
  const { estimateArtCost } = await import('@/lib/agents/art-director');
  return {
    artRepo: () => h.state.repo,
    hasImageAi: () => h.state.hasImageAi,
    artCost: () => estimateArtCost({ openai: false, gemini: true }),
    artDeps: (repo: MemoryArtRepo, workspaceId: string) => ({
      repo,
      workspaceId,
      generate: (request: Parameters<ArtGenerator>[0]) => h.state.generate(request),
      assertBudget: async () => {
        if (h.state.budgetError) throw new ApiError(h.state.budgetError.message, h.state.budgetError.status);
      },
      now: () => repo.clock.now
    })
  };
});

import { GET, POST } from '@/app/api/agentes/arte/route';
import { ArtImageError } from '@/lib/agents/art-director';
import { memoryArtRepo, postTask, request } from '@/lib/agents/art-test-repo';

interface Body {
  error?: string;
  arte?: { id: string; estado: string; nota: string | null; arte: Record<string, unknown> | null } | null;
  estimativa?: { usd: number | null; maxUsd: number | null; texto: string };
  imagemConfigurada?: boolean;
}

/** O trabalho roda enquanto o corpo é lido (keep-alive): lê tudo antes de devolver, para o estado já estar pronto. */
const post = async (body: unknown) => {
  const res = await POST(new Request('http://localhost/api/agentes/arte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  return new Response(await res.text(), { status: res.status });
};
const get = (query: string) => GET(new Request(`http://localhost/api/agentes/arte${query}`));

/** O corpo das rotas lentas vem com espaços de keep-alive antes do JSON. */
const read = async (res: Response) => {
  const text = await res.text();
  return { text, json: JSON.parse(text) as Body };
};

const IMAGE = { bytes: new Uint8Array([137, 80, 78, 71, 9, 9, 9, 9]), type: 'image/png', provider: 'Gemini (imagem)', prompt: 'p', json: {}, postPrompt: 'pp', postJson: {}, warning: '', brandJson: '{}' };

beforeEach(() => {
  h.state.repo = memoryArtRepo();
  h.state.repo.tasks.push(postTask());
  h.state.repo.requests.push(request());
  h.state.hasImageAi = true;
  h.state.budgetError = null;
  h.state.generated = 0;
  h.state.generate = async () => {
    h.state.generated += 1;
    return IMAGE;
  };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('POST /api/agentes/arte', () => {
  it('gera a arte do post aprovado e devolve a tarefa, sem a imagem nem chave', async () => {
    const res = await post({ taskId: 'post-task-1' });
    const { text, json } = await read(res);
    expect(res.status).toBe(200);
    expect(json.error).toBeUndefined();
    expect(json.arte).toMatchObject({ estado: 'aguardando_aprovacao', arte: { date: '2026-12-18', slot: 1, imagem: '/api/posts/2026-12-18/image?slot=1', imageProvider: 'Gemini (imagem)' } });
    expect(text).not.toContain('137');
    expect(text).not.toContain(SECRET);
    expect(h.state.repo.posts).toHaveLength(1);
    expect(h.state.repo.posts[0].image).toBe(IMAGE.bytes);
  });

  it('não publica, não agenda e não aprova: a tarefa espera o dono', async () => {
    await post({ taskId: 'post-task-1' });
    const art = h.state.repo.tasks.find((t) => t.kind === 'arte');
    expect(art?.estado).toBe('aguardando_aprovacao');
    expect(art?.decididaEm).toBeNull();
    // A tarefa do post continua como estava
    expect(h.state.repo.tasks.find((t) => t.id === 'post-task-1')?.estado).toBe('aprovada');
  });

  it('409 (no corpo) se o post ainda não foi aprovado', async () => {
    h.state.repo.tasks[0].estado = 'aguardando_aprovacao';
    const { json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.error).toMatch(/Aprove o texto/);
    expect(h.state.generated).toBe(0);
  });

  it('409 (no corpo) se já existe arte para o post', async () => {
    await post({ taskId: 'post-task-1' });
    const { json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.error).toMatch(/já tem arte/);
    expect(h.state.generated).toBe(1);
    expect(h.state.repo.posts).toHaveLength(1);
  });

  it('sem imagem (nenhuma IA entrega) a arte falha com a nota e nada é salvo', async () => {
    h.state.generate = async () => {
      throw new ArtImageError('A imagem do post não foi gerada. A IA de imagem não respondeu.');
    };
    const { json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.arte).toMatchObject({ estado: 'falhou', nota: 'A imagem do post não foi gerada. A IA de imagem não respondeu.', arte: null });
    expect(h.state.repo.posts).toHaveLength(0);
  });

  it('erro inesperado da IA não vaza a chave', async () => {
    h.state.generate = async () => {
      throw new Error(`falhou com a chave ${SECRET}`);
    };
    const { text, json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.arte?.estado).toBe('falhou');
    expect(text).not.toContain(SECRET);
  });

  it('429 em português quando o teto diário de gasto passou', async () => {
    h.state.budgetError = { message: 'O teto diário de gasto com IA foi alcançado.', status: 429 };
    const { json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.error).toBe('O teto diário de gasto com IA foi alcançado.');
    expect(h.state.generated).toBe(0);
  });

  it('503 se nenhuma IA de imagem está configurada', async () => {
    h.state.hasImageAi = false;
    const { json } = await read(await post({ taskId: 'post-task-1' }));
    expect(json.error).toMatch(/Nenhuma IA de imagem/);
    expect(h.state.repo.tasks.filter((t) => t.kind === 'arte')).toHaveLength(0);
  });

  it('400 sem taskId ou com um id estranho', async () => {
    expect((await read(await post({}))).json.error).toMatch(/taskId/);
    expect((await read(await post({ taskId: '../etc/passwd' }))).json.error).toMatch(/taskId/);
  });

  it('404 para um post que não existe', async () => {
    const { json } = await read(await post({ taskId: 'nao-existe' }));
    expect(json.error).toMatch(/não encontrada/);
  });
});

describe('GET /api/agentes/arte', () => {
  it('sem arte devolve null, a estimativa de custo e se há IA de imagem', async () => {
    const res = await get('?taskId=post-task-1');
    const json = (await res.json()) as Body;
    expect(res.status).toBe(200);
    expect(json.arte).toBeNull();
    expect(json.estimativa?.texto).toContain('US$ 0,03');
    expect(json.imagemConfigurada).toBe(true);
  });

  it('depois de gerar, devolve a arte do post (só o endereço da imagem)', async () => {
    await post({ taskId: 'post-task-1' });
    const res = await get('?taskId=post-task-1');
    const text = await res.text();
    const json = JSON.parse(text) as Body;
    expect(json.arte).toMatchObject({ estado: 'aguardando_aprovacao', arte: { imagem: '/api/posts/2026-12-18/image?slot=1' } });
    expect(text).not.toContain('137');
  });

  it('400 sem taskId e 404 para um post que não existe', async () => {
    expect((await get('')).status).toBe(400);
    expect((await get('?taskId=nao-existe')).status).toBe(404);
  });
});
