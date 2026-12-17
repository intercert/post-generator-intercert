// Testes das rotas /api/agentes/pedidos com o banco e a IA simulados: sem rede, sem banco e sem chave de verdade.
// O Prisma simulado só sabe achar a empresa: qualquer outro uso (criar Post, por exemplo) lançaria erro e quebraria o teste.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemoryRepo } from '@/lib/agents/order-test-repo';

const SECRET = 'sk-chave-secreta-de-teste-' + 'z'.repeat(20);

const POST_JSON = JSON.stringify({
  layout: 'cartao',
  eyebrow: 'DIA DO CLIENTE',
  titulo: 'Cuidar de quem **confia em você**',
  subtitulo: 'Atendimento que resolve.',
  itens: [],
  cta: 'Fale com a gente',
  legenda: 'Cuidar de quem confia em você é o nosso trabalho. #intercert',
  image_prompt: 'A friendly office scene',
  image_spec: {}
});

const h = vi.hoisted(() => ({
  state: {
    repo: null as unknown as MemoryRepo,
    asked: [] as Array<Record<string, unknown>>,
    hasAi: true,
    fail: false,
    plan: '{"posts":[]}'
  }
}));

// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: 'ws-1' }) } }) }));

const answer = async (args: Record<string, unknown>) => {
  h.state.asked.push(args);
  if (h.state.fail) throw new Error(`falhou com a chave ${SECRET}`);
  const text = args.task === 'revisao-marca' ? '{"pontos":[]}' : args.task === 'plano-pedido' ? h.state.plan : POST_JSON;
  return { text, provider: args.provider, model: 'modelo-teste' };
};

vi.mock('@/lib/ai/complete', () => ({ completeText: (args: Record<string, unknown>) => answer(args) }));
vi.mock('@/lib/agents/orders-server', () => ({
  orderRepo: () => h.state.repo,
  hasTextAi: () => h.state.hasAi,
  executorDeps: async (repo: MemoryRepo, workspaceId: string, provider: string) => ({
    repo,
    workspaceId,
    provider,
    complete: answer,
    configured: { openai: false, gemini: true, claude: true },
    now: () => repo.clock.now
  })
}));

import { GET as getDetail } from '@/app/api/agentes/pedidos/[id]/route';
import { POST as cancel } from '@/app/api/agentes/pedidos/[id]/cancelar/route';
import { POST as execute } from '@/app/api/agentes/pedidos/[id]/executar/route';
import { GET as list, POST as create } from '@/app/api/agentes/pedidos/route';
import { memoryRepo } from '@/lib/agents/order-test-repo';

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

/** O corpo das rotas lentas vem com espaços de keep-alive antes do JSON. */
interface TaskBody {
  agent: string;
  kind: string;
  estado: string;
  titulo: string;
  output: unknown;
  nota: string | null;
  decididaEm: string | null;
}
interface Body {
  error?: string;
  usouIa?: boolean;
  execucao?: { executadas: number; falhas: number; interrompida: string | null };
  pedido: { id: string; titulo: string; estado: string; briefing: unknown; resumo: { total: number; aguardandoVoce: number }; tarefas: TaskBody[] };
}
const read = async (res: Response) => {
  const text = await res.text();
  return { text, json: JSON.parse(text) as Body };
};

const createOrder = async (briefing: Record<string, unknown> = { objetivo: 'Post de data', tema: 'Dia do Cliente' }) => {
  const res = await create(new Request('http://localhost/api/agentes/pedidos', json({ briefing })));
  return read(res);
};

beforeEach(() => {
  h.state.repo = memoryRepo();
  h.state.asked.length = 0;
  h.state.hasAi = true;
  h.state.fail = false;
  h.state.plan = '{"posts":[]}';
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('POST /api/agentes/pedidos', () => {
  it('cria o pedido e o plano: um post e a revisão, na fila, sem rodar nada nem chamar a IA', async () => {
    const { json: body } = await createOrder();
    expect(body.pedido).toMatchObject({ titulo: 'Dia do Cliente', estado: 'planejado', briefing: { objetivo: 'Post de data', tema: 'Dia do Cliente' } });
    expect(body.pedido.tarefas.map((t: TaskBody) => [t.agent, t.kind, t.estado])).toEqual([
      ['redator', 'post', 'pendente'],
      ['revisor-de-marca', 'revisao', 'pendente']
    ]);
    expect(body.pedido.resumo).toMatchObject({ total: 2, aguardandoVoce: 0 });
    expect(body.usouIa).toBe(false);
    expect(h.state.asked).toHaveLength(0);
    // A revisão aponta para o id do post gravado
    expect(h.state.repo.tasks[1].input).toMatchObject({ postTaskId: h.state.repo.tasks[0].id });
  });

  it('aceita o briefing direto no corpo', async () => {
    const res = await create(new Request('http://localhost/x', json({ objetivo: 'Divulgar o e-CNPJ' })));
    const { json: body } = await read(res);
    expect(body.pedido.titulo).toBe('Divulgar o e-CNPJ');
  });

  it('campanha com IA: o coordenador usa a tarefa plano-pedido e aproveita a divisão válida', async () => {
    h.state.plan = JSON.stringify({ posts: ['A', 'B', 'C', 'D'].map((t) => ({ tema: `Tema ${t}`, angulo: 'a', formato: 'feed' })) });
    const { json: body } = await createOrder({ objetivo: 'Campanha de 4 posts', tema: 'e-CNPJ' });
    expect(body.usouIa).toBe(true);
    expect(body.pedido.tarefas).toHaveLength(8);
    expect(h.state.asked).toHaveLength(1);
    expect(h.state.asked[0]).toMatchObject({ task: 'plano-pedido', workspaceId: 'ws-1' });
    expect(body.pedido.tarefas[0].titulo).toContain('Tema A');
  });

  it('campanha sem IA configurada ainda tem plano', async () => {
    h.state.hasAi = false;
    const { json: body } = await createOrder({ objetivo: 'Campanha de 3 posts' });
    expect(body.pedido.tarefas).toHaveLength(6);
    expect(body.usouIa).toBe(false);
  });

  it('briefing inválido volta como { error } e não grava nada', async () => {
    const { json: body } = await createOrder({ objetivo: '  ' });
    expect(body.error).toBe('Diga o objetivo do pedido.');
    expect(h.state.repo.requests).toHaveLength(0);
    const bad = await read(await create(new Request('http://localhost/x', json({ briefing: { objetivo: 'a', formato: 'tv' } }))));
    expect(bad.json.error).toMatch(/Formato inválido/);
    const noJson = await read(await create(new Request('http://localhost/x', { method: 'POST', body: 'oi' })));
    expect(noJson.json.error).toMatch(/JSON/);
  });
});

describe('GET /api/agentes/pedidos', () => {
  it('lista os pedidos da empresa com a contagem de tarefas por estado', async () => {
    await createOrder();
    const res = await list();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.pedidos).toHaveLength(1);
    expect(body.pedidos[0].resumo.porEstado).toMatchObject({ pendente: 2, aguardando_aprovacao: 0 });
    expect(body.pedidos[0].resumo.porAgente.map((a: { agent: string }) => a.agent)).toEqual(['redator', 'revisor-de-marca']);
  });

  it('não mostra pedido de outra empresa', async () => {
    await createOrder();
    h.state.repo.requests[0].workspaceId = 'outra-empresa';
    expect((await (await list()).json()).pedidos).toEqual([]);
    const id = h.state.repo.requests[0].id;
    expect((await getDetail(new Request('http://localhost/x'), ctx(id))).status).toBe(404);
  });
});

describe('GET /api/agentes/pedidos/[id]', () => {
  it('devolve o pedido com as tarefas como TaskView', async () => {
    const { json: created } = await createOrder();
    const res = await getDetail(new Request('http://localhost/x'), ctx(created.pedido.id));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.pedido.tarefas[0]).toMatchObject({ requestId: created.pedido.id, agent: 'redator', kind: 'post', estado: 'pendente', output: null, nota: null, decididaEm: null });
    expect(Object.keys(body.pedido.tarefas[0]).sort()).toEqual(['agent', 'createdAt', 'decididaEm', 'estado', 'id', 'kind', 'nota', 'output', 'requestId', 'titulo']);
  });

  it('pedido inexistente ou id estranho: 404', async () => {
    expect((await getDetail(new Request('http://localhost/x'), ctx('nao-existe'))).status).toBe(404);
    expect((await getDetail(new Request('http://localhost/x'), ctx('../../etc'))).status).toBe(404);
  });
});

describe('POST /api/agentes/pedidos/[id]/executar', () => {
  it('roda as tarefas e devolve o pedido com os rascunhos, esperando o dono', async () => {
    const { json: created } = await createOrder();
    const res = await execute(new Request('http://localhost/x', json({})), ctx(created.pedido.id));
    const { json: body } = await read(res);
    expect(body.execucao).toEqual({ executadas: 2, falhas: 0, interrompida: null });
    expect(body.pedido.estado).toBe('concluido');
    expect(body.pedido.tarefas.map((t: TaskBody) => t.estado)).toEqual(['aguardando_aprovacao', 'aguardando_aprovacao']);
    expect(body.pedido.tarefas[0].output).toMatchObject({ titulo: 'Cuidar de quem **confia em você**', formatoId: 'instagram-feed-quadrado' });
    expect(body.pedido.resumo.aguardandoVoce).toBe(2);
    expect(h.state.asked.map((a) => a.task)).toEqual(['texto-post', 'revisao-marca']);
  });

  it('aceita o corpo vazio e escolhe a IA pedida', async () => {
    const { json: created } = await createOrder();
    await read(await execute(new Request('http://localhost/x', { method: 'POST' }), ctx(created.pedido.id)));
    expect(h.state.asked[0]).toMatchObject({ task: 'texto-post', provider: 'claude' });
    const second = (await createOrder()).json;
    await read(await execute(new Request('http://localhost/x', json({ provider: 'openai' })), ctx(second.pedido.id)));
    expect(h.state.asked.filter((a) => a.task === 'texto-post').at(-1)).toMatchObject({ provider: 'openai' });
  });

  it('erro da IA vira falhou com nota curta e a resposta nunca traz a chave', async () => {
    const { json: created } = await createOrder();
    h.state.fail = true;
    const { text, json: body } = await read(await execute(new Request('http://localhost/x', json({})), ctx(created.pedido.id)));
    expect(body.pedido.tarefas[0]).toMatchObject({ estado: 'falhou', nota: 'A IA não conseguiu escrever o post agora. Tente de novo em instantes.' });
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/api[_-]?key|sk-/i);
  });

  it('"refazer" tenta de novo o que falhou', async () => {
    const { json: created } = await createOrder();
    h.state.fail = true;
    await read(await execute(new Request('http://localhost/x', json({})), ctx(created.pedido.id)));
    h.state.fail = false;
    const { json: body } = await read(await execute(new Request('http://localhost/x', json({ refazer: true })), ctx(created.pedido.id)));
    expect(body.pedido.tarefas.map((t: TaskBody) => t.estado)).toEqual(['aguardando_aprovacao', 'aguardando_aprovacao']);
  });

  it('sem IA configurada: erro claro e nada roda', async () => {
    const { json: created } = await createOrder();
    h.state.hasAi = false;
    const { json: body } = await read(await execute(new Request('http://localhost/x', json({})), ctx(created.pedido.id)));
    expect(body.error).toMatch(/Nenhuma IA de texto está configurada/);
    expect(h.state.repo.tasks.every((t) => t.estado === 'pendente')).toBe(true);
  });

  it('pedido inexistente, de outra empresa ou cancelado: erro no corpo', async () => {
    expect((await read(await execute(new Request('http://localhost/x', json({})), ctx('nao-existe')))).json.error).toBe('Pedido não encontrado.');
    const { json: created } = await createOrder();
    await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(created.pedido.id));
    expect((await read(await execute(new Request('http://localhost/x', json({})), ctx(created.pedido.id)))).json.error).toBe('Este pedido foi cancelado.');
  });
});

describe('POST /api/agentes/pedidos/[id]/cancelar', () => {
  it('recusa o que está na fila e marca o pedido como cancelado', async () => {
    const { json: created } = await createOrder();
    const res = await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(created.pedido.id));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.pedido.estado).toBe('cancelado');
    expect(body.pedido.tarefas.map((t: TaskBody) => [t.estado, t.nota])).toEqual([
      ['recusada', 'Pedido cancelado pelo dono antes de começar.'],
      ['recusada', 'Pedido cancelado pelo dono antes de começar.']
    ]);
    expect(body.pedido.tarefas[0].decididaEm).toBeTruthy();
  });

  it('cancelar de novo é 409, pedido concluído também, e inexistente é 404', async () => {
    const { json: created } = await createOrder();
    const id = created.pedido.id;
    await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(id));
    expect((await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(id))).status).toBe(409);
    expect((await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx('nao-existe'))).status).toBe(404);

    const done = (await createOrder()).json.pedido.id;
    await read(await execute(new Request('http://localhost/x', json({})), ctx(done)));
    const res = await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(done));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/já foi concluído/);
  });

  it('o que já foi entregue continua esperando o dono quando o pedido é cancelado no meio', async () => {
    const { json: created } = await createOrder({ objetivo: 'Campanha de 2 posts' });
    h.state.repo.tasks[0].estado = 'aguardando_aprovacao';
    h.state.repo.requests[0].estado = 'em_andamento';
    const body = await (await cancel(new Request('http://localhost/x', { method: 'POST' }), ctx(created.pedido.id))).json();
    expect(body.pedido.tarefas.map((t: TaskBody) => t.estado)).toEqual(['aguardando_aprovacao', 'recusada', 'recusada', 'recusada']);
  });
});
