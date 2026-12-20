// A aprovação do cliente de ponta a ponta, com o banco simulado: o dono cria o link (rotas protegidas), o cliente abre,
// vê e responde pelas rotas públicas, e a resposta aparece na caixa de Aprovações sem decidir a tarefa (AD-8).
// Sem rede, sem banco e sem chave de API.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id?: string };

const h = vi.hoisted(() => {
  process.env.PUBLIC_BASE_URL = 'https://painel.exemplo.com.br';
  const state = {
    tasks: [] as Row[],
    posts: [] as Row[],
    approvals: [] as Row[],
    failDb: false
  };
  return { state };
});

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  let n = 0;
  const matchValue = (actual: unknown, expected: unknown): boolean => {
    if (expected !== null && typeof expected === 'object' && !(expected instanceof Date)) {
      const op = expected as { in?: unknown[]; gt?: Date };
      if (op.in) return op.in.includes(actual);
      if (op.gt) return actual instanceof Date && actual.getTime() > op.gt.getTime();
    }
    return actual === expected;
  };
  const match = (row: Row, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => matchValue(row[k], v));
  const pick = (row: Row, select?: Record<string, boolean>) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k]])) : row);
  const prisma = {
    workspace: { upsert: async () => ({ id: 'ws1' }), findUnique: async () => ({ id: 'ws1', name: 'Intercert Soluções' }) },
    agentTask: {
      findFirst: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => {
        const r = s.tasks.find((x) => match(x, where));
        return r ? pick(r, select) : null;
      },
      findMany: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => s.tasks.filter((r) => match(r, where)).map((r) => pick(r, select))
    },
    agentSuggestion: { findMany: async () => [] },
    post: {
      findUnique: async ({ where, select }: { where: { workspaceId_date_slot: Record<string, unknown> }; select?: Record<string, boolean> }) => {
        const r = s.posts.find((x) => match(x, where.workspaceId_date_slot));
        return r ? pick(r, select) : null;
      }
    },
    clientApproval: {
      create: async ({ data }: { data: Row }) => {
        const row = { id: `ca${++n}`, estado: 'aguardando', nomeCliente: null, comentario: null, respondidoEm: null, createdAt: new Date(), ...data } as Row;
        s.approvals.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        if (s.failDb) throw new Error('connect ECONNREFUSED 10.1.2.3:3306 (usuário dbadmin)');
        return s.approvals.find((r) => r.tokenHash === where.tokenHash) ?? null;
      },
      findMany: async ({ where, take }: { where: Record<string, unknown>; take?: number }) =>
        s.approvals
          .filter((r) => match(r, where))
          .sort((a, b) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime() || String(b.id).localeCompare(String(a.id)))
          .slice(0, take),
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = s.approvals.filter((r) => match(r, where));
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      }
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)
  };
  return { getPrisma: () => prisma };
});

import { GET as inboxGet } from '@/app/api/agentes/aprovacoes/route';
import { POST as cancelPost } from '@/app/api/agentes/cliente-link/cancelar/route';
import { GET as linkGet, POST as linkPost } from '@/app/api/agentes/cliente-link/route';
import { GET as imageGet } from '@/app/api/public/aprovacao/[codigo]/imagem/route';
import { GET as publicGet, POST as publicPost } from '@/app/api/public/aprovacao/[codigo]/route';
import { hashCode } from '@/lib/agents/client-approval';

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

beforeEach(() => {
  const s = h.state;
  s.failDb = false;
  s.approvals = [];
  (globalThis as { __clientApprovalGuard?: unknown }).__clientApprovalGuard = undefined;
  process.env.PUBLIC_BASE_URL = 'https://painel.exemplo.com.br';
  s.tasks = [
    {
      id: 'tarefaArte',
      workspaceId: 'ws1',
      requestId: null,
      agent: 'diretor-de-arte',
      kind: 'arte',
      titulo: 'Arte do certificado',
      input: { postTaskId: 'tarefaPost' },
      output: { postId: 'p1', date: '2026-12-20', slot: 1, formatId: 'instagram-feed-quadrado', titulo: 'Certificado A1 em dia', imageProvider: 'Gemini (custo US$ 0,04)' },
      estado: 'aguardando_aprovacao',
      nota: 'nota interna do dono',
      decididaEm: null,
      createdAt: new Date('2026-12-17T10:00:00Z')
    },
    {
      id: 'tarefaPost',
      workspaceId: 'ws1',
      requestId: null,
      agent: 'redator',
      kind: 'post',
      titulo: 'Post do certificado',
      input: {},
      output: { tema: 'Certificado', formato: 'feed', formatoId: 'x', layout: 'cartao', eyebrow: '', titulo: 'Seu certificado em dia', subtitulo: '', itens: [], cta: '', legenda: 'Renove antes de vencer.', hashtags: ['certificado', '#digital'], provider: 'openai', model: 'gpt-segredo' },
      estado: 'aguardando_aprovacao',
      nota: null,
      decididaEm: null,
      createdAt: new Date('2026-12-17T09:00:00Z')
    }
  ];
  s.posts = [
    { workspaceId: 'ws1', date: '2026-12-20', slot: 1, titulo: 'Certificado A1 em dia', legenda: 'Renove seu certificado A1 antes de vencer.', image: PNG, imageType: 'image/png', imagePrompt: 'prompt interno', usedProvider: 'openai', imageProvider: 'Gemini', brandJson: '{"segredo":1}' }
  ];
});

let ipCounter = 0;
const nextIp = () => `203.0.113.${++ipCounter}`;
const ctx = (codigo: string) => ({ params: Promise.resolve({ codigo }) });
const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const get = (url: string, ip = nextIp()) => new Request(`http://localhost${url}`, { headers: { 'x-forwarded-for': ip } });

async function newLink(body: Record<string, unknown> = { taskId: 'tarefaArte' }) {
  const res = await linkPost(post('/api/agentes/cliente-link', body));
  const json = await res.json();
  return { res, json, codigo: typeof json.url === 'string' ? (json.url as string).split('/aprovar/')[1] : '' };
}

describe('rotas do dono', () => {
  it('cria o link com a URL do PUBLIC_BASE_URL e não guarda o código', async () => {
    const { res, json, codigo } = await newLink();
    expect(res.status).toBe(200);
    expect(json.url).toBe(`https://painel.exemplo.com.br/aprovar/${codigo}`);
    expect(codigo).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Date.parse(json.expiraEm)).toBeGreaterThan(Date.now() + 6.9 * 86_400_000);
    expect(res.headers.get('cache-control')).toMatch(/no-store/);
    expect(h.state.approvals).toHaveLength(1);
    expect(h.state.approvals[0].tokenHash).toBe(hashCode(codigo));
    expect(JSON.stringify(h.state.approvals)).not.toContain(codigo);
  });

  it('sem PUBLIC_BASE_URL responde um erro claro em português e não cria link', async () => {
    delete process.env.PUBLIC_BASE_URL;
    const { res, json } = await newLink();
    expect(res.status).toBe(503);
    expect(json.error).toMatch(/endereço público/);
    expect(json.error).toMatch(/cliente/);
    expect(h.state.approvals).toHaveLength(0);
  });

  it('PUBLIC_BASE_URL sem https também é recusado', async () => {
    process.env.PUBLIC_BASE_URL = 'http://painel.exemplo.com.br';
    expect((await newLink()).res.status).toBe(503);
  });

  it('funciona para a tarefa de post e para um dia do calendário; item que não existe dá 404', async () => {
    expect((await newLink({ taskId: 'tarefaPost' })).res.status).toBe(200);
    expect((await newLink({ date: '2026-12-20', slot: 1 })).res.status).toBe(200);
    expect((await newLink({ taskId: 'nao-existe' })).res.status).toBe(404);
    expect((await newLink({ date: '2026-12-21', slot: 1 })).res.status).toBe(404);
    expect((await newLink({})).res.status).toBe(400);
  });

  it('uma tarefa que não é arte nem post não vai ao cliente', async () => {
    h.state.tasks.push({ id: 'pauta1', workspaceId: 'ws1', kind: 'pauta', titulo: 'Pauta', output: { propostas: [] }, input: {}, estado: 'aguardando_aprovacao' });
    expect((await newLink({ taskId: 'pauta1' })).res.status).toBe(404);
  });

  it('GET devolve o estado do link e a resposta, nunca o código', async () => {
    const { codigo } = await newLink();
    await publicPost(post(`/api/public/aprovacao/${codigo}`, { decisao: 'ajustes', nome: 'Maria', comentario: 'Troque a foto.' }, { 'x-forwarded-for': nextIp() }), ctx(codigo));
    const res = await linkGet(get('/api/agentes/cliente-link?taskId=tarefaArte'));
    const body = await res.json();
    expect(body.link).toMatchObject({ estado: 'ajustes', nomeCliente: 'Maria', comentario: 'Troque a foto.' });
    expect(JSON.stringify(body)).not.toContain(codigo);
    expect(JSON.stringify(body)).not.toContain(hashCode(codigo));
    expect((await (await linkGet(get('/api/agentes/cliente-link?taskId=tarefaPost'))).json()).link).toBeNull();
    expect((await linkGet(get('/api/agentes/cliente-link'))).status).toBe(400);
  });

  it('cancelar tira o link do ar na hora', async () => {
    const { codigo } = await newLink();
    const res = await cancelPost(post('/api/agentes/cliente-link/cancelar', { taskId: 'tarefaArte' }));
    expect(await res.json()).toEqual({ cancelados: 1 });
    expect((await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo))).status).toBe(404);
  });
});

describe('rotas públicas: ver', () => {
  it('mostra só o mínimo e não vaza nada interno', async () => {
    const { codigo } = await newLink();
    const res = await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(['cliente', 'hashtags', 'legenda', 'temImagem', 'titulo']);
    expect(body).toEqual({ cliente: 'Intercert Soluções', titulo: 'Certificado A1 em dia', legenda: 'Renove seu certificado A1 antes de vencer.', hashtags: ['certificado', '#digital'], temImagem: true });
    const text = JSON.stringify(body);
    for (const secret of ['tarefaArte', 'tarefaPost', 'ws1', 'ca1', 'Gemini', 'openai', 'gpt-segredo', 'US$', 'nota interna', 'prompt interno', 'segredo', hashCode(codigo)]) expect(text).not.toContain(secret);
  });

  it('manda cabeçalhos de privacidade: sem cache, sem Referer, sem indexação', async () => {
    const { codigo } = await newLink();
    const res = await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo));
    expect(res.headers.get('cache-control')).toMatch(/no-store/);
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('a tarefa de post (só texto) abre sem imagem', async () => {
    const { codigo } = await newLink({ taskId: 'tarefaPost' });
    const body = await (await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo))).json();
    expect(body).toMatchObject({ titulo: 'Seu certificado em dia', temImagem: false });
    const img = await imageGet(get(`/api/public/aprovacao/${codigo}/imagem`), ctx(codigo));
    expect(img.status).toBe(404);
  });

  it('código inexistente, cancelado, vencido e mal formado: respostas idênticas (404, mesmo corpo e cabeçalhos)', async () => {
    const vencido = await newLink({ taskId: 'tarefaPost' });
    h.state.approvals[0].expiraEm = new Date(Date.now() - 1000);
    const cancelado = await newLink({ date: '2026-12-20', slot: 1 });
    await cancelPost(post('/api/agentes/cliente-link/cancelar', { date: '2026-12-20', slot: 1 }));
    const codes = ['G'.repeat(43), cancelado.codigo, vencido.codigo, 'abc', '../../etc/passwd', '%3Cscript%3E'];
    const answers = await Promise.all(codes.map(async (c) => ({ res: await publicGet(get(`/api/public/aprovacao/${c}`), ctx(c)) })));
    const bodies = await Promise.all(answers.map((a) => a.res.text()));
    for (const [i, { res }] of answers.entries()) {
      expect(res.status, codes[i]).toBe(404);
      expect(bodies[i]).toBe(bodies[0]);
      expect(res.headers.get('cache-control')).toBe(answers[0].res.headers.get('cache-control'));
    }
    expect(JSON.parse(bodies[0]).error).toMatch(/não está disponível/);
  });
});

describe('rotas públicas: a imagem', () => {
  it('serve só a arte do post, com tipo certo e sem cache', async () => {
    const { codigo } = await newLink();
    const res = await imageGet(get(`/api/public/aprovacao/${codigo}/imagem`), ctx(codigo));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('cache-control')).toMatch(/no-store/);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(Array.from(new Uint8Array(await res.arrayBuffer()))).toEqual(Array.from(PNG));
  });

  it('cancelado, respondido ou código errado: nada de imagem', async () => {
    const { codigo } = await newLink();
    expect((await imageGet(get(`/api/public/aprovacao/${'H'.repeat(43)}/imagem`), ctx('H'.repeat(43)))).status).toBe(404);
    await publicPost(post(`/api/public/aprovacao/${codigo}`, { decisao: 'aprovado' }, { 'x-forwarded-for': nextIp() }), ctx(codigo));
    expect((await imageGet(get(`/api/public/aprovacao/${codigo}/imagem`), ctx(codigo))).status).toBe(410);
  });

  it('SVG no banco não é servido', async () => {
    h.state.posts[0].imageType = 'image/svg+xml';
    const { codigo } = await newLink();
    expect((await imageGet(get(`/api/public/aprovacao/${codigo}/imagem`), ctx(codigo))).status).toBe(404);
  });
});

describe('rotas públicas: responder', () => {
  const answer = (codigo: string, body: unknown, ip = nextIp()) => publicPost(post(`/api/public/aprovacao/${codigo}`, body, { 'x-forwarded-for': ip }), ctx(codigo));

  it('aprova uma vez; a segunda tentativa e a página respondem 410 em português', async () => {
    const { codigo } = await newLink();
    const ok = await answer(codigo, { decisao: 'aprovado', nome: 'Ana' });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, decisao: 'aprovado' });
    const again = await answer(codigo, { decisao: 'ajustes', comentario: 'Mudei de ideia.' });
    expect(again.status).toBe(410);
    expect(await again.json()).toMatchObject({ respondido: true, decisao: 'aprovado', error: expect.stringMatching(/já foi respondido/) });
    expect((await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo))).status).toBe(410);
    expect(h.state.approvals[0]).toMatchObject({ estado: 'aprovado', nomeCliente: 'Ana', comentario: null });
  });

  it('pedir ajustes grava o comentário em texto puro', async () => {
    const { codigo } = await newLink();
    const ok = await answer(codigo, { decisao: 'ajustes', comentario: 'Troque <b>a foto</b> da capa.' });
    expect(ok.status).toBe(200);
    expect(h.state.approvals[0]).toMatchObject({ estado: 'ajustes', comentario: 'Troque a foto da capa.' });
  });

  it('ajustes sem comentário, comentário gigante, decisão estranha e corpo ruim: 400/413, e o link segue valendo', async () => {
    const { codigo } = await newLink();
    expect((await answer(codigo, { decisao: 'ajustes' })).status).toBe(400);
    expect((await answer(codigo, { decisao: 'ajustes', comentario: 'a'.repeat(1001) })).status).toBe(400);
    expect((await answer(codigo, { decisao: 'publicar' })).status).toBe(400);
    expect((await answer(codigo, 'isto não é json')).status).toBe(400);
    expect((await answer(codigo, '[1,2]')).status).toBe(400);
    expect((await answer(codigo, { decisao: 'aprovado', comentario: 'x'.repeat(9000) })).status).toBe(413);
    expect(h.state.approvals[0].estado).toBe('aguardando');
    expect((await answer(codigo, { decisao: 'aprovado' })).status).toBe(200);
  });

  it('código errado responde 404 mesmo com corpo inválido (não revela nada)', async () => {
    const res = await answer('J'.repeat(43), 'lixo');
    expect(res.status).toBe(404);
  });

  it('a resposta NÃO decide a tarefa: ela segue aguardando e o selo aparece na caixa', async () => {
    const { codigo } = await newLink();
    await answer(codigo, { decisao: 'ajustes', comentario: 'Mais contraste no título.' });
    expect(h.state.tasks.find((t) => t.id === 'tarefaArte')).toMatchObject({ estado: 'aguardando_aprovacao', decididaEm: null });

    const inbox = await (await inboxGet(get('/api/agentes/aprovacoes'))).json();
    const arte = inbox.itens.find((i: { id: string }) => i.id === 'tarefa:tarefaArte');
    const postItem = inbox.itens.find((i: { id: string }) => i.id === 'tarefa:tarefaPost');
    expect(arte.cliente).toMatchObject({ estado: 'ajustes', comentario: 'Mais contraste no título.' });
    expect(postItem.cliente).toBeUndefined();
    expect(JSON.stringify(inbox)).not.toContain(codigo);
    expect(JSON.stringify(inbox)).not.toContain(hashCode(codigo));
  });
});

describe('limites e falhas', () => {
  it('muitas falhas do mesmo IP: 429 com Retry-After; outro IP segue normal', async () => {
    const ip = '198.51.100.7';
    for (let i = 0; i < 15; i++) {
      const c = `k${i}`.padEnd(43, 'x');
      expect((await publicGet(get(`/api/public/aprovacao/${c}`, ip), ctx(c))).status).toBe(404);
    }
    const blocked = await publicGet(get(`/api/public/aprovacao/${'L'.repeat(43)}`, ip), ctx('L'.repeat(43)));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('600');
    expect((await publicGet(get(`/api/public/aprovacao/${'L'.repeat(43)}`, '198.51.100.8'), ctx('L'.repeat(43)))).status).toBe(404);
  });

  it('falha do banco nas rotas públicas: 500 genérico, sem endereço, usuário nem mensagem do driver', async () => {
    const { codigo } = await newLink();
    h.state.failDb = true;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await publicGet(get(`/api/public/aprovacao/${codigo}`), ctx(codigo));
    spy.mockRestore();
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toMatch(/10\.1\.2\.3|ECONNREFUSED|dbadmin|3306/);
    expect(JSON.parse(text).error).toMatch(/Tente de novo/);
  });
});
