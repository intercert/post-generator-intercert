// Execução de um pedido com o repositório em memória e a IA simulada: sem banco, sem rede e sem chave de API.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompleteArgs } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import { planDeterministic } from './coordinator';
import { buildPostRequest, executeRequest, failureNote, prazoText, STALE_MS, TaskError, type ExecutorDeps } from './executor';
import { memoryRepo, type MemoryRepo } from './order-test-repo';
import type { PostDraft, ReviewOutput } from './order-types';

const WS = 'ws-1';
const SECRET = 'sk-chave-secreta-de-teste-' + 'z'.repeat(20);

const POST_JSON = JSON.stringify({
  layout: 'cartao',
  eyebrow: 'DIA DO CLIENTE',
  titulo: 'Cuidar de quem **confia em você**',
  subtitulo: 'Atendimento que resolve.',
  itens: [],
  cta: 'Fale com a gente',
  legenda: 'Cuidar de quem confia em você é o nosso trabalho. #certificadodigital #intercert',
  image_prompt: 'A friendly office scene',
  image_spec: { subject: 'person' },
  // Só é lido quando o formato é carrossel
  slides: [
    { titulo: 'Capa do carrossel', texto: 'Arraste' },
    { titulo: 'Um ponto', texto: 'Explicação curta.' },
    { titulo: 'Fale com a gente', texto: 'Chame no direct.' }
  ]
});

interface Ai {
  calls: CompleteArgs[];
  /** Respostas do texto do post, uma por chamada; a última se repete. */
  posts: Array<string | Error>;
  review: string | Error;
}

function setup(): { repo: MemoryRepo; ai: Ai; deps: ExecutorDeps } {
  const repo = memoryRepo();
  const ai: Ai = { calls: [], posts: [POST_JSON], review: '{"pontos":[]}' };
  let postCalls = 0;
  const deps: ExecutorDeps = {
    repo,
    workspaceId: WS,
    provider: 'claude',
    configured: { openai: false, gemini: true, claude: true },
    complete: async (args) => {
      ai.calls.push(args);
      const next = args.task === 'revisao-marca' ? ai.review : (ai.posts[Math.min(postCalls++, ai.posts.length - 1)] ?? POST_JSON);
      if (next instanceof Error) throw next;
      return { text: next, provider: args.provider, model: 'modelo-teste' };
    },
    now: () => repo.clock.now
  };
  return { repo, ai, deps };
}

/** Grava um pedido planejado pelo coordenador e devolve o id. */
async function order(repo: MemoryRepo, objetivo = 'Post de data', extra: Record<string, unknown> = {}): Promise<string> {
  const briefing = { objetivo, tema: 'Dia do Cliente', ...extra };
  return repo.createRequest(WS, briefing, planDeterministic(briefing));
}

const task = (repo: MemoryRepo, i: number) => repo.tasks[i];

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('executar um pedido', () => {
  it('o Redator escreve e o Revisor confere, nessa ordem; os dois esperam o dono e o pedido conclui', async () => {
    const { repo, ai, deps } = setup();
    const id = await order(repo);
    const result = await executeRequest(deps, id);

    expect(result).toEqual({ executadas: 2, falhas: 0, interrompida: null });
    expect(ai.calls.map((c) => c.task)).toEqual(['texto-post', 'revisao-marca']);
    expect(task(repo, 0)).toMatchObject({ estado: 'aguardando_aprovacao', nota: null });
    expect(task(repo, 1)).toMatchObject({ estado: 'aguardando_aprovacao' });
    expect(repo.requests[0].estado).toBe('concluido');

    const draft = task(repo, 0).output as PostDraft;
    expect(draft).toMatchObject({ tema: 'Dia do Cliente', formato: 'feed', formatoId: 'instagram-feed-quadrado', layout: 'cartao', titulo: 'Cuidar de quem **confia em você**', provider: 'claude', model: 'modelo-teste' });
    expect(draft.hashtags).toEqual(['#certificadodigital', '#intercert']);
    expect(draft.legenda).toContain('#certificadodigital');

    const review = task(repo, 1).output as ReviewOutput;
    expect(review.postTaskId).toBe(task(repo, 0).id);
    expect(review.review.veredito).toBeDefined();
  });

  it('não gera imagem: o rascunho guarda só o texto (nada do prompt de imagem)', async () => {
    const { repo, ai, deps } = setup();
    await executeRequest(deps, await order(repo));
    expect(ai.calls.every((c) => c.task !== 'imagem-post')).toBe(true);
    const out = JSON.stringify(task(repo, 0).output);
    expect(out).not.toContain('friendly office scene');
    expect(out).not.toContain('image_prompt');
  });

  it('o post vai pelo prompt da marca da geração, com o tema, o público e as observações', async () => {
    const { repo, ai, deps } = setup();
    repo.brand = { ...(await import('@/lib/brand')).DEFAULT_BRAND, nome: 'InterCert' };
    const id = await order(repo, 'Post de data', { publico: 'Contadores', observacoes: 'Sem promoções', prazo: '2026-12-24', formato: 'story' });
    await executeRequest(deps, id);
    const call = ai.calls[0];
    expect(call).toMatchObject({ task: 'texto-post', provider: 'claude', json: true, workspaceId: WS });
    expect(call.system).toContain('InterCert');
    expect(call.system).toContain('STORY');
    expect(call.user).toContain('Criar post para o tema: Dia do Cliente.');
    expect(call.user).toContain('Público: Contadores.');
    expect(call.user).toContain('Sem promoções');
    expect(call.user).toContain('24 de dezembro de 2026');
    // Story não tem legenda: o texto de apoio sai sem hashtags
    expect((task(repo, 0).output as PostDraft).formatoId).toBe('instagram-story');
  });

  it('o post SEMPRE espera o dono, mesmo com a autonomia mais solta (AD-8); a revisão pode se aprovar sozinha', async () => {
    const { repo, deps } = setup();
    repo.autonomy = { redator: 'pedir_so_o_importante', 'revisor-de-marca': 'pedir_so_o_importante' };
    await executeRequest(deps, await order(repo));
    expect(task(repo, 0).estado).toBe('aguardando_aprovacao');
    expect(task(repo, 1).estado).toBe('aprovada');
  });

  it('sem linha de autonomia vale sempre_pedir: a revisão também espera', async () => {
    const { repo, deps } = setup();
    await executeRequest(deps, await order(repo));
    expect(task(repo, 1).estado).toBe('aguardando_aprovacao');
  });

  it('o pedido passa por em andamento enquanto roda', async () => {
    const { repo, deps } = setup();
    const seen: string[] = [];
    const original = repo.setRequestState;
    repo.setRequestState = async (ws, id, estado) => {
      seen.push(estado);
      return original(ws, id, estado);
    };
    await executeRequest(deps, await order(repo));
    expect(seen).toContain('em_andamento');
    expect(seen.at(-1)).toBe('concluido');
  });

  it('carrossel: o Redator escreve a copy de cada slide; sem os slides, tenta de novo e falha', async () => {
    const { repo, ai, deps } = setup();
    await executeRequest(deps, await order(repo, 'Post de data', { formato: 'carrossel' }));
    expect(ai.calls[0].system).toContain('ESTE POST É UM CARROSSEL');
    expect((task(repo, 0).output as PostDraft).slides).toHaveLength(3);

    const other = setup();
    other.ai.posts = [JSON.stringify({ ...JSON.parse(POST_JSON), slides: [] })];
    await executeRequest(other.deps, await order(other.repo, 'Post de data', { formato: 'carrossel' }));
    expect(task(other.repo, 0).estado).toBe('falhou');
    expect(other.ai.calls.filter((c) => c.task === 'texto-post')).toHaveLength(2);
  });

  it('campanha: os posts seguintes veem os títulos dos anteriores para não repetir', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = [POST_JSON, POST_JSON.replace('Cuidar de quem', 'Quem cuida de quem')];
    await executeRequest(deps, await order(repo, 'Campanha de 2 posts'));
    const postCalls = ai.calls.filter((c) => c.task === 'texto-post');
    expect(postCalls).toHaveLength(2);
    expect(postCalls[0].system).not.toContain('Posts recentes da marca');
    expect(postCalls[1].system).toContain('Posts recentes da marca');
    expect(postCalls[1].system).toContain('Cuidar de quem confia em você');
    expect(repo.tasks.filter((t) => t.kind === 'post')).toHaveLength(2);
    expect(repo.tasks.every((t) => t.estado === 'aguardando_aprovacao')).toBe(true);
  });

  it('roda na ordem do plano e só as pendentes: uma segunda chamada não repete trabalho', async () => {
    const { repo, ai, deps } = setup();
    const id = await order(repo);
    await executeRequest(deps, id);
    const again = await executeRequest(deps, id);
    expect(again.executadas).toBe(0);
    expect(ai.calls).toHaveLength(2);
  });
});

describe('falhas', () => {
  it('erro da IA vira falhou com nota curta, sem a chave nem o texto do erro; a revisão não tem o que revisar', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = [new Error(`401 Incorrect API key provided: ${SECRET}`)];
    const result = await executeRequest(deps, await order(repo));

    expect(result.falhas).toBe(2);
    expect(task(repo, 0)).toMatchObject({ estado: 'falhou', nota: 'A IA não conseguiu escrever o post agora. Tente de novo em instantes.', output: null });
    expect(task(repo, 1)).toMatchObject({ estado: 'falhou', nota: 'Não há um post entregue para revisar.' });
    expect(ai.calls.map((c) => c.task)).toEqual(['texto-post']);
    expect(JSON.stringify(repo.tasks)).not.toContain(SECRET);
    expect(repo.requests[0].estado).toBe('concluido');
  });

  it('resposta que não é um post válido: tenta mais uma vez; se repetir, falha com nota clara', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = ['não sou JSON', '{"titulo":"sem legenda"}'];
    await executeRequest(deps, await order(repo));
    expect(ai.calls.filter((c) => c.task === 'texto-post')).toHaveLength(2);
    expect(task(repo, 0)).toMatchObject({ estado: 'falhou', nota: 'A IA respondeu num formato que não deu para ler. Tente de novo.' });
  });

  it('primeira resposta ruim e segunda boa: o post sai', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = ['não sou JSON', POST_JSON];
    await executeRequest(deps, await order(repo));
    expect(task(repo, 0).estado).toBe('aguardando_aprovacao');
  });

  it('o teto diário de gasto (429) para a execução e deixa o resto na fila', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = [new ApiError('O teto diário de gasto com IA foi alcançado.', 429)];
    const result = await executeRequest(deps, await order(repo, 'Campanha de 2 posts'));
    expect(result.interrompida).toBe('O teto diário de gasto com IA foi alcançado.');
    expect(task(repo, 0).estado).toBe('falhou');
    expect(repo.tasks.slice(1).every((t) => t.estado === 'pendente')).toBe(true);
    expect(repo.requests[0].estado).toBe('em_andamento');
  });

  it('sem IA configurada a nota diz o que fazer', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = [new Error('Nenhuma IA de texto está configurada.')];
    await executeRequest(deps, await order(repo));
    expect(task(repo, 0).nota).toBe('Nenhuma IA de texto está configurada. Adicione uma chave de API no servidor.');
  });

  it('"refazer" volta as que falharam para a fila e roda de novo', async () => {
    const { repo, ai, deps } = setup();
    ai.posts = [new Error('boom'), POST_JSON];
    const id = await order(repo);
    await executeRequest(deps, id);
    expect(task(repo, 0).estado).toBe('falhou');
    const again = await executeRequest(deps, id);
    expect(again.executadas).toBe(0);

    const retry = await executeRequest(deps, id, { retryFailed: true });
    expect(retry.executadas).toBe(2);
    expect(repo.tasks.map((t) => t.estado)).toEqual(['aguardando_aprovacao', 'aguardando_aprovacao']);
    expect(task(repo, 0).nota).toBeNull();
  });

  it('a nota nunca repassa a mensagem de um erro desconhecido', () => {
    expect(failureNote(new Error(SECRET), 'padrão')).toBe('padrão');
    expect(failureNote('texto', 'padrão')).toBe('padrão');
    expect(failureNote(new TaskError('minha nota'), 'padrão')).toBe('minha nota');
    expect(failureNote(new ApiError('limite', 429), 'padrão')).toBe('limite');
    expect(failureNote(new ApiError('x'.repeat(500), 400), 'padrão').length).toBeLessThanOrEqual(300);
  });
});

describe('proteções', () => {
  it('pedido que não existe, de outra empresa ou cancelado não roda', async () => {
    const { repo, ai, deps } = setup();
    const id = await order(repo);
    await expect(executeRequest(deps, 'nada')).rejects.toMatchObject({ status: 404 });
    await expect(executeRequest({ ...deps, workspaceId: 'outra-empresa' }, id)).rejects.toMatchObject({ status: 404 });
    repo.requests[0].estado = 'cancelado';
    await expect(executeRequest(deps, id)).rejects.toMatchObject({ status: 409 });
    expect(ai.calls).toHaveLength(0);
  });

  it('tarefas de outra empresa não são tocadas', async () => {
    const { repo, deps } = setup();
    const id = await order(repo);
    repo.tasks.forEach((t) => (t.workspaceId = 'outra-empresa'));
    const result = await executeRequest(deps, id);
    expect(result.executadas).toBe(0);
    expect(repo.tasks.every((t) => t.estado === 'pendente')).toBe(true);
  });

  it('tarefa que outra execução já pegou é pulada; a parada há muito tempo é refeita', async () => {
    const { repo, ai, deps } = setup();
    const id = await order(repo);
    task(repo, 0).estado = 'em_andamento';
    task(repo, 0).updatedAt = repo.clock.now;
    const r1 = await executeRequest(deps, id);
    // Nada roda: o post é de outra execução e a revisão espera por ele (fica na fila, sem falhar)
    expect(r1.executadas).toBe(0);
    expect(task(repo, 0).estado).toBe('em_andamento');
    expect(task(repo, 1).estado).toBe('pendente');
    expect(ai.calls).toHaveLength(0);

    task(repo, 0).updatedAt = new Date(repo.clock.now.getTime() - STALE_MS - 1000);
    const r2 = await executeRequest(deps, id);
    expect(r2.executadas).toBe(2);
    expect(task(repo, 0).estado).toBe('aguardando_aprovacao');
  });

  it('cancelar no meio da execução impede o que não começou', async () => {
    const { repo, deps } = setup();
    const id = await order(repo, 'Campanha de 2 posts');
    const original = repo.finishTask;
    repo.finishTask = async (ws, taskId, patch) => {
      await original(ws, taskId, patch);
      repo.requests[0].estado = 'cancelado';
    };
    const result = await executeRequest(deps, id);
    expect(result.interrompida).toBe('O pedido foi cancelado.');
    expect(result.executadas).toBe(1);
    expect(repo.tasks.slice(1).every((t) => t.estado === 'pendente')).toBe(true);
    expect(repo.requests[0].estado).toBe('cancelado');
  });

  it('tarefa de tipo que não é executada por aqui falha com nota, sem derrubar o resto', async () => {
    const { repo, deps } = setup();
    const id = await order(repo);
    repo.tasks.push({ ...task(repo, 0), id: 'tarefa-x', kind: 'pauta', titulo: 'Pauta', input: { ordem: 9 }, estado: 'pendente' });
    const result = await executeRequest(deps, id);
    expect(result.falhas).toBe(1);
    expect(repo.tasks.find((t) => t.id === 'tarefa-x')).toMatchObject({ estado: 'falhou', nota: 'Este tipo de tarefa ainda não é executado por aqui.' });
  });

  it('tarefa sem tema (dado estragado) falha com nota, sem chamar a IA', async () => {
    const { repo, ai, deps } = setup();
    const id = await order(repo);
    task(repo, 0).input = { ordem: 0 };
    await executeRequest(deps, id);
    expect(task(repo, 0)).toMatchObject({ estado: 'falhou', nota: 'A tarefa está sem tema. Faça um novo pedido.' });
    expect(ai.calls).toHaveLength(0);
  });
});

describe('pedido ao Redator', () => {
  it('junta objetivo e ângulo, público, observações e a data', () => {
    const r = buildPostRequest({ ordem: 0, tema: 'e-CNPJ', angulo: 'Mostra o benefício', formato: 'feed', objetivo: 'Campanha', publico: 'Contadores', observacoes: 'Sem preço', prazo: '2026-12-24', posicao: 2, total: 4 });
    expect(r.topic).toBe('e-CNPJ');
    expect(r.objetivo).toBe('Campanha. Mostra o benefício');
    expect(r.detalhes).toContain('post 2 de 4');
    expect(r.detalhes).toContain('Público: Contadores.');
    expect(r.detalhes).toContain('Sem preço');
    expect(r.dataPost).toBe('24 de dezembro de 2026');
  });

  it('post avulso não fala de campanha e prazo livre segue como escrito', () => {
    const r = buildPostRequest({ ordem: 0, tema: 't', angulo: '', formato: 'feed', objetivo: 'o', prazo: 'até sexta', posicao: 1, total: 1 });
    expect(r.detalhes).toBe('');
    expect(r.dataPost).toBe('até sexta');
    expect(prazoText(undefined)).toBe('');
  });
});
