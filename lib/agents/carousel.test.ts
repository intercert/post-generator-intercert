// Carrossel: leitura dos slides, geração slide a slide com a imagem simulada e o bloqueio da publicação (sem IA, banco ou rede).
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { ArtImageError, generateArt, getArt, getCarousels, getSlide, type ArtDeps, type ArtGenerator } from '@/lib/agents/art-director';
import { DRAFT, memoryArtRepo, postTask, request, WS } from '@/lib/agents/art-test-repo';
import { carouselCostText } from '@/lib/agents/art-types';
import { MAX_SLIDES, parseSlides, readSlides } from '@/lib/agents/carousel';
import { STALE_MS } from '@/lib/agents/executor';
import { prepare, type PublicationRepo } from '@/lib/publishing/publish';

const slides = (n: number) => Array.from({ length: n }, (_, i) => ({ titulo: `Título ${i + 1}`, texto: `Texto ${i + 1}` }));

function setup(n = 4) {
  const repo = memoryArtRepo();
  repo.tasks.push(postTask({ output: { ...DRAFT, formato: 'carrossel', slides: slides(n) } }));
  repo.requests.push(request());
  /** Slides (pela ordem) que a IA simulada não entrega. */
  const broken = new Set<number>();
  const generate = vi.fn<ArtGenerator>(async ({ slide }) => {
    if (broken.has(slide!.ordem)) throw new ArtImageError('Sem imagem agora.');
    return { bytes: new Uint8Array([slide!.ordem]), type: 'image/png', provider: 'simulada', prompt: 'p', json: {}, postPrompt: 'pp', postJson: {}, warning: '', brandJson: '{}' };
  });
  const deps: ArtDeps = { repo, workspaceId: WS, generate, assertBudget: vi.fn(async () => undefined), now: () => repo.clock.now };
  const asked = () => generate.mock.calls.map(([r]) => r.slide!.ordem);
  return { repo, deps, generate, broken, asked };
}

describe('leitura dos slides', () => {
  it('menos de 3 não vale; mais de 8 mantém a chamada final', () => {
    expect(readSlides(slides(2))).toEqual([]);
    const cut = readSlides(slides(11));
    expect(cut).toHaveLength(MAX_SLIDES);
    expect(cut.at(-1)?.titulo).toBe('Título 11');
  });

  it('lê os slides do JSON da IA, mesmo com cercas de código', () => {
    expect(parseSlides('```json\n' + JSON.stringify({ slides: slides(3) }) + '\n```')).toHaveLength(3);
    expect(parseSlides('não é JSON')).toEqual([]);
  });

  it('o custo total é o de uma imagem vezes o número de slides', () => {
    expect(carouselCostText({ usd: 0.04, maxUsd: 0.08, texto: '' }, 5)).toContain('US$ 0,20');
  });
});

describe('gerar o carrossel', () => {
  it('uma arte por slide, a capa vai para o calendário e a tarefa espera o dono', async () => {
    const { repo, deps, asked } = setup();
    const art = await generateArt(deps, 'post-task-1');
    expect(asked()).toEqual([1, 2, 3, 4]);
    expect(art.estado).toBe('aguardando_aprovacao');
    expect(art.carrossel).toMatchObject({ total: 4, prontos: 4 });
    expect(repo.posts).toHaveLength(1);
    expect(repo.posts[0]).toMatchObject({ carouselTaskId: art.id, image: new Uint8Array([1]) });
  });

  it('falha em um slide: refaz só ele, sem pagar de novo pelos prontos', async () => {
    const { repo, deps, generate, broken, asked } = setup();
    broken.add(3);
    const first = await generateArt(deps, 'post-task-1');
    expect(first.estado).toBe('falhou');
    expect(first.carrossel).toMatchObject({ total: 4, prontos: 3 });
    expect(first.carrossel?.slides[2]).toMatchObject({ imagem: null, nota: 'Sem imagem agora.' });
    expect(repo.posts).toHaveLength(0);

    broken.clear();
    generate.mockClear();
    const second = await generateArt(deps, 'post-task-1', 3);
    expect(asked()).toEqual([3]);
    expect(second.estado).toBe('aguardando_aprovacao');
    expect(repo.posts).toHaveLength(1);
  });

  it('para depois de duas falhas seguidas e no teto de gasto', async () => {
    const a = setup(6);
    [1, 2, 3, 4, 5, 6].forEach((n) => a.broken.add(n));
    await generateArt(a.deps, 'post-task-1');
    expect(a.asked()).toEqual([1, 2]);

    const b = setup();
    let calls = 0;
    b.deps.assertBudget = async () => {
      if (++calls > 2) throw new ApiError('Teto diário atingido.', 429);
    };
    const art = await generateArt(b.deps, 'post-task-1');
    expect(b.asked()).toEqual([1, 2]);
    expect(art.carrossel?.slides[3].nota).toBe('Teto diário atingido.');
  });

  it('número de slide que não existe é recusado sem gastar', async () => {
    const { deps, generate } = setup();
    await expect(generateArt(deps, 'post-task-1', 9)).rejects.toMatchObject({ status: 400 });
    expect(generate).not.toHaveBeenCalled();
  });

  it('uma geração parada há muito tempo aparece como falha', async () => {
    const { repo, deps } = setup();
    const art = await generateArt(deps, 'post-task-1');
    Object.assign(repo.tasks.find((t) => t.id === art.id)!, { estado: 'em_andamento' });
    const later = new Date(repo.clock.now.getTime() + STALE_MS + 1);
    expect((await getArt(repo, WS, 'post-task-1', later))?.estado).toBe('falhou');
  });

  it('outra empresa não vê os slides', async () => {
    const { repo, deps } = setup();
    const art = await generateArt(deps, 'post-task-1');
    await expect(getSlide(repo, 'outra', art.id, 1)).rejects.toMatchObject({ status: 404 });
    expect(await getCarousels(repo, 'outra', 'req-1')).toEqual([]);
    expect(await getCarousels(repo, WS, 'req-1')).toHaveLength(1);
  });
});

describe('publicação', () => {
  it('um carrossel não é publicado nem agendado como imagem única', async () => {
    const key = Buffer.alloc(32, 1).toString('base64');
    const repo = { postOfDay: async () => ({ formatId: 'instagram-feed-retrato', legenda: 'x', image: new Uint8Array([1]), imageProvider: 'simulada', carousel: true }) } as unknown as PublicationRepo;
    const accounts = { find: async () => ({ estado: 'conectada' }) } as never;
    await expect(prepare({ repo, accounts, workspaceId: WS, date: '2026-12-20', slot: 1, env: { PUBLIC_BASE_URL: 'https://painel.test', TOKEN_ENCRYPTION_KEY: key } })).rejects.toThrow('carrossel');
  });
});
