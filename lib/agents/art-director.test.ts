// Testes do Diretor de arte: escolha do dia e da posição, geração com a imagem simulada (nenhuma IA, banco ou rede é usada).
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { addDays, ArtImageError, estimateArtCost, generateArt, getArt, pickArtSlot, SEARCH_DAYS, type ArtDeps, type ArtGenerator, type ArtImage } from '@/lib/agents/art-director';
import { DRAFT, memoryArtRepo, postTask, request, WS, type MemoryArtRepo } from '@/lib/agents/art-test-repo';
import { needsApproval } from '@/lib/agents/autonomy';

const SECRET = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);
const IMAGE_BYTES = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);

const IMAGE: ArtImage = {
  bytes: IMAGE_BYTES,
  type: 'image/png',
  provider: 'Gemini (arte completa, 3 referências)',
  prompt: 'prompt da imagem',
  json: { modo: 'referencias' },
  postPrompt: 'prompt do post',
  postJson: { prompt: 'x' },
  warning: '',
  brandJson: '{"nome":"InterCert"}'
};

function setup(opts: { generate?: ArtGenerator; budget?: ArtDeps['assertBudget']; prazo?: string } = {}) {
  const repo = memoryArtRepo();
  repo.tasks.push(postTask());
  repo.requests.push(request({ briefing: { objetivo: 'Lembrar a renovação do certificado', ...(opts.prazo ? { prazo: opts.prazo } : {}) } }));
  const generate = vi.fn<ArtGenerator>(opts.generate ?? (async () => IMAGE));
  const assertBudget = vi.fn(opts.budget ?? (async () => undefined));
  const deps: ArtDeps = { repo, workspaceId: WS, generate, assertBudget, now: () => repo.clock.now };
  return { repo, deps, generate, assertBudget };
}

const artTasks = (repo: MemoryArtRepo) => repo.tasks.filter((t) => t.kind === 'arte');

describe('addDays', () => {
  it('passa de mês e de ano', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(addDays('2026-12-17', 1)).toBe('2026-12-18');
  });
});

describe('pickArtSlot', () => {
  const today = '2026-12-17';
  const none = new Set<string>();

  it('usa o prazo quando é uma data livre', () => {
    expect(pickArtSlot({ prazo: '2026-12-24', today, taken: none })).toEqual({ date: '2026-12-24', slot: 1, doPrazo: true, prazoRecusado: null });
  });

  it('usa a posição 2 do prazo quando a 1 está ocupada', () => {
    expect(pickArtSlot({ prazo: '2026-12-24', today, taken: new Set(['2026-12-24:1']) })).toMatchObject({ date: '2026-12-24', slot: 2, doPrazo: true });
  });

  it('com o prazo cheio, vai para o primeiro dia livre a partir de amanhã', () => {
    const taken = new Set(['2026-12-24:1', '2026-12-24:2']);
    expect(pickArtSlot({ prazo: '2026-12-24', today, taken })).toEqual({ date: '2026-12-18', slot: 1, doPrazo: false, prazoRecusado: '2026-12-24' });
  });

  it('prazo que já passou não vale; hoje ainda vale', () => {
    expect(pickArtSlot({ prazo: '2026-12-10', today, taken: none })).toMatchObject({ date: '2026-12-18', doPrazo: false, prazoRecusado: '2026-12-10' });
    expect(pickArtSlot({ prazo: '2026-12-17', today, taken: none })).toMatchObject({ date: '2026-12-17', doPrazo: true });
  });

  it('prazo em texto livre ou inválido é ignorado', () => {
    expect(pickArtSlot({ prazo: 'até sexta', today, taken: none })).toEqual({ date: '2026-12-18', slot: 1, doPrazo: false, prazoRecusado: null });
    expect(pickArtSlot({ prazo: '2026-02-30', today, taken: none })).toMatchObject({ date: '2026-12-18', prazoRecusado: null });
  });

  it('sem prazo, pega amanhã; se amanhã está cheio, o próximo dia livre', () => {
    expect(pickArtSlot({ today, taken: none })).toMatchObject({ date: '2026-12-18', slot: 1 });
    const taken = new Set(['2026-12-18:1', '2026-12-18:2', '2026-12-19:1']);
    expect(pickArtSlot({ today, taken })).toMatchObject({ date: '2026-12-19', slot: 2 });
  });

  it('hoje nunca é escolhido sem prazo (começa em amanhã)', () => {
    expect(pickArtSlot({ today, taken: none })?.date).not.toBe(today);
  });

  it('devolve null se nada está livre dentro da janela', () => {
    const taken = new Set<string>();
    for (let i = 1; i <= SEARCH_DAYS; i++) {
      taken.add(`${addDays(today, i)}:1`);
      taken.add(`${addDays(today, i)}:2`);
    }
    expect(pickArtSlot({ today, taken })).toBeNull();
  });
});

describe('estimateArtCost', () => {
  it('mostra o preço por imagem e o máximo com a segunda tentativa', () => {
    const e = estimateArtCost({ openai: false, gemini: true });
    expect(e.usd).toBe(0.0336);
    expect(e.maxUsd).toBe(0.0672);
    expect(e.texto).toContain('US$ 0,03');
    expect(e.texto).toContain('US$ 0,07');
  });

  it('sem IA de imagem configurada não inventa preço', () => {
    expect(estimateArtCost({ openai: false, gemini: false })).toMatchObject({ usd: null, maxUsd: null });
  });
});

describe('generateArt: sucesso', () => {
  it('gera, salva o post com imagem no calendário e entrega a arte para o dono aprovar', async () => {
    const { repo, deps, generate } = setup();
    const view = await generateArt(deps, 'post-task-1');

    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0]).toMatchObject({ draft: DRAFT, date: '2026-12-18' });

    expect(repo.posts).toHaveLength(1);
    const saved = repo.posts[0];
    expect(saved).toMatchObject({ workspaceId: WS, date: '2026-12-18', slot: 1, formatId: 'instagram-feed-quadrado', layout: 'cartao', imageProvider: IMAGE.provider, imageType: 'image/png', usedProvider: 'claude' });
    expect(saved.titulo).toBe('Seu certificado digital sempre em dia');
    expect(saved.legenda).toBe(DRAFT.legenda);
    expect(saved.image).toBe(IMAGE_BYTES);
    expect(saved.entry).toMatchObject({ objetivo: 'Lembrar a renovação do certificado' });

    const task = artTasks(repo)[0];
    expect(task).toMatchObject({ agent: 'diretor-de-arte', kind: 'arte', requestId: 'req-1', estado: 'aguardando_aprovacao', input: { postTaskId: 'post-task-1' } });
    expect(task.output).toEqual({ postId: saved.id, date: '2026-12-18', slot: 1, formatId: 'instagram-feed-quadrado', titulo: 'Seu certificado digital sempre em dia', imageProvider: IMAGE.provider });
    expect(view.estado).toBe('aguardando_aprovacao');
    expect(view.arte).toMatchObject({ date: '2026-12-18', slot: 1, imagem: '/api/posts/2026-12-18/image?slot=1' });
  });

  it('usa o prazo do briefing quando o dia está livre e não escreve nota', async () => {
    const { repo, deps } = setup({ prazo: '2026-12-24' });
    const view = await generateArt(deps, 'post-task-1');
    expect(repo.posts[0]).toMatchObject({ date: '2026-12-24', slot: 1 });
    expect(view.nota).toBeNull();
  });

  it('com o dia do prazo ocupado, vai para o primeiro dia livre e conta isso ao dono', async () => {
    const { repo, deps } = setup({ prazo: '2026-12-24' });
    repo.planned.push('2026-12-24:1', '2026-12-24:2');
    const view = await generateArt(deps, 'post-task-1');
    expect(repo.posts[0]).toMatchObject({ date: '2026-12-18', slot: 1 });
    expect(view.nota).toContain('24/12/2026');
    expect(view.nota).toContain('18/12/2026');
  });

  it('respeita um dia que já tem item no calendário (a unicidade é por dia e posição)', async () => {
    const { repo, deps } = setup();
    repo.planned.push('2026-12-18:1');
    await generateArt(deps, 'post-task-1');
    expect(repo.posts[0]).toMatchObject({ date: '2026-12-18', slot: 2 });
  });

  it('o aviso da imagem (texto não conferido) chega à nota e ao post', async () => {
    const { repo, deps } = setup({ generate: async () => ({ ...IMAGE, warning: 'Não consegui conferir o texto da arte.' }) });
    const view = await generateArt(deps, 'post-task-1');
    expect(view.nota).toContain('Não consegui conferir');
    expect(repo.posts[0].imageWarning).toContain('Não consegui conferir');
  });

  it('a arte sempre espera o dono, mesmo com a autonomia solta (AD-8)', () => {
    expect(needsApproval('pedir_so_o_importante', 'arte')).toBe(true);
    expect(needsApproval('sempre_pedir', 'arte')).toBe(true);
  });

  it('nada na resposta traz os bytes da imagem nem chave', async () => {
    const { deps } = setup({ generate: async () => ({ ...IMAGE, json: { chave: 'x' } }) });
    const view = await generateArt(deps, 'post-task-1');
    const text = JSON.stringify(view);
    expect(text).not.toContain('137');
    expect(text).not.toContain('base64');
    expect(text).not.toContain(SECRET);
    expect(Object.keys(view.arte ?? {}).sort()).toEqual(['date', 'formatId', 'imageProvider', 'imagem', 'postId', 'slot', 'titulo']);
  });
});

describe('generateArt: falhas depois de começar', () => {
  it('sem imagem (imageError) a tarefa falha com nota em português e NADA é salvo', async () => {
    const { repo, deps } = setup({
      generate: async () => {
        throw new ArtImageError('A imagem do post não foi gerada. Nenhuma IA de imagem está configurada.');
      }
    });
    const view = await generateArt(deps, 'post-task-1');
    expect(view.estado).toBe('falhou');
    expect(view.nota).toBe('A imagem do post não foi gerada. Nenhuma IA de imagem está configurada.');
    expect(view.arte).toBeNull();
    expect(repo.posts).toHaveLength(0);
    expect(artTasks(repo)[0].output).toBeNull();
  });

  it('erro inesperado vira nota genérica, sem a mensagem do provedor', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { repo, deps } = setup({
      generate: async () => {
        throw new Error(`falhou com a chave ${SECRET}`);
      }
    });
    const view = await generateArt(deps, 'post-task-1');
    expect(view.estado).toBe('falhou');
    expect(JSON.stringify(view)).not.toContain(SECRET);
    expect(warn.mock.calls.flat().join(' ')).not.toContain(SECRET);
    expect(repo.posts).toHaveLength(0);
    warn.mockRestore();
  });

  it('sem dia livre na janela, falha antes de gastar com a imagem', async () => {
    const { repo, deps, generate } = setup();
    for (let i = 1; i <= SEARCH_DAYS; i++) repo.planned.push(`${addDays('2026-12-17', i)}:1`, `${addDays('2026-12-17', i)}:2`);
    const view = await generateArt(deps, 'post-task-1');
    expect(view.estado).toBe('falhou');
    expect(view.nota).toContain('dia livre');
    expect(generate).not.toHaveBeenCalled();
  });

  it('se o dia foi ocupado enquanto a imagem era feita, falha e não salva por cima', async () => {
    const { repo, deps } = setup({
      generate: async () => {
        repo.planned.push('2026-12-18:1');
        return IMAGE;
      }
    });
    const view = await generateArt(deps, 'post-task-1');
    expect(view.estado).toBe('falhou');
    expect(view.nota).toContain('ocupado');
    expect(repo.posts).toHaveLength(0);
  });

  it('"Tentar de novo": uma arte que falhou volta a rodar na mesma tarefa', async () => {
    let ok = false;
    const { repo, deps } = setup({
      generate: async () => {
        if (!ok) throw new ArtImageError('A IA de imagem não respondeu.');
        return IMAGE;
      }
    });
    const first = await generateArt(deps, 'post-task-1');
    expect(first.estado).toBe('falhou');
    ok = true;
    const second = await generateArt(deps, 'post-task-1');
    expect(second.estado).toBe('aguardando_aprovacao');
    expect(second.id).toBe(first.id);
    expect(artTasks(repo)).toHaveLength(1);
    expect(second.nota).toBeNull();
  });
});

describe('generateArt: o que impede de começar (nada muda)', () => {
  const rejects = async (deps: ArtDeps, status: number, message?: RegExp) => {
    const error = await generateArt(deps, 'post-task-1').then(
      () => null,
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(status);
    if (message) expect((error as ApiError).message).toMatch(message);
  };

  it('409 se o post ainda não foi aprovado', async () => {
    for (const estado of ['aguardando_aprovacao', 'pendente', 'recusada', 'falhou', 'em_andamento'] as const) {
      const { repo, deps, generate } = setup();
      repo.tasks[0].estado = estado;
      await rejects(deps, 409, /Aprove o texto/);
      expect(generate).not.toHaveBeenCalled();
      expect(artTasks(repo)).toHaveLength(0);
    }
  });

  it('409 se a tarefa não é um post', async () => {
    const { repo, deps } = setup();
    repo.tasks[0].kind = 'revisao';
    await rejects(deps, 409, /post de Pedidos/);
  });

  it('409 se a empresa da tarefa não bate', async () => {
    const { repo, deps } = setup();
    repo.tasks[0].workspaceId = 'outra-empresa';
    // O repositório filtra por empresa: a tarefa de outra empresa nem aparece
    await rejects(deps, 404);
    const guarded = { ...deps, repo: { ...repo, findTask: async () => ({ ...repo.tasks[0] }) } as MemoryArtRepo };
    await rejects(guarded, 409, /outra empresa/);
  });

  it('404 se a tarefa não existe', async () => {
    const { deps } = setup();
    const error = await generateArt(deps, 'nao-existe').catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(404);
  });

  it('409 se o rascunho está vazio', async () => {
    const { repo, deps } = setup();
    repo.tasks[0].output = {};
    await rejects(deps, 409, /vazio/);
  });

  it('409 se já existe arte para o post (entregue, aprovada, recusada ou rodando agora)', async () => {
    for (const estado of ['aguardando_aprovacao', 'aprovada', 'recusada', 'em_andamento'] as const) {
      const { repo, deps, generate } = setup();
      repo.tasks.push({ ...postTask({ id: 'arte-x', kind: 'arte', agent: 'diretor-de-arte', input: { postTaskId: 'post-task-1' }, estado }), updatedAt: repo.clock.now });
      await rejects(deps, 409);
      expect(generate).not.toHaveBeenCalled();
      expect(repo.posts).toHaveLength(0);
    }
  });

  it('uma arte em andamento há mais de 10 minutos (servidor reiniciado) pode ser refeita', async () => {
    const { repo, deps } = setup();
    repo.tasks.push({ ...postTask({ id: 'arte-x', kind: 'arte', agent: 'diretor-de-arte', input: { postTaskId: 'post-task-1' }, estado: 'em_andamento' }), updatedAt: new Date('2026-12-17T11:30:00Z') });
    const view = await generateArt(deps, 'post-task-1');
    expect(view.estado).toBe('aguardando_aprovacao');
    expect(view.id).toBe('arte-x');
  });

  it('429 quando o teto diário de gasto passou: nada é criado nem gerado', async () => {
    const { repo, deps, generate } = setup({
      budget: async () => {
        throw new ApiError('O teto diário de gasto com IA foi alcançado. Tente amanhã.', 429);
      }
    });
    await rejects(deps, 429, /teto diário/);
    expect(generate).not.toHaveBeenCalled();
    expect(artTasks(repo)).toHaveLength(0);
  });

  it('o teto é conferido pela empresa do pedido', async () => {
    const { deps, assertBudget } = setup();
    await generateArt(deps, 'post-task-1');
    expect(assertBudget).toHaveBeenCalledWith(WS);
  });

  it('409 sem identidade visual salva: não gasta com uma marca padrão', async () => {
    const { repo, deps, generate } = setup();
    repo.brand = null;
    await rejects(deps, 409, /identidade visual/);
    expect(generate).not.toHaveBeenCalled();
    expect(artTasks(repo)).toHaveLength(0);
  });
});

describe('getArt', () => {
  it('devolve a arte do post, ou null se ainda não há', async () => {
    const { repo, deps } = setup();
    expect(await getArt(repo, WS, 'post-task-1')).toBeNull();
    await generateArt(deps, 'post-task-1');
    expect((await getArt(repo, WS, 'post-task-1'))?.estado).toBe('aguardando_aprovacao');
  });

  it('404 para uma tarefa que não é um post da empresa', async () => {
    const { repo } = setup();
    await expect(getArt(repo, WS, 'nao-existe')).rejects.toMatchObject({ status: 404 });
    await expect(getArt(repo, 'outra', 'post-task-1')).rejects.toMatchObject({ status: 404 });
  });
});
