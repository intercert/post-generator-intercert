// Rotas do Estrategista com o banco e a IA simulados: pedir a pauta grava sugestões "sugerida" (e nada mais), aprovar cria
// só o rascunho no calendário, o dia cheio dá 409, e nenhuma resposta traz chave de API. Sem rede, sem banco e sem chave real.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id: string };

const h = vi.hoisted(() => {
  process.env.OPENAI_API_KEY = 'sk-SEGREDO-openai-123';
  process.env.GEMINI_API_KEY = 'SEGREDO-gemini-456';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-SEGREDO-claude-789';
  const state = {
    brand: null as { profile: string; logo: string; logoClara: string } | null,
    entries: [] as Row[],
    suggestions: [] as Row[],
    posts: [] as Row[],
    writes: { post: 0, publication: 0 }
  };
  const answer = { text: '' };
  return { state, answer, complete: vi.fn() };
});

// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/ai/complete', () => ({ completeText: h.complete }));
vi.mock('@/lib/publishing/media-repo', () => ({ prismaMediaRepo: () => ({}) }));
vi.mock('@/lib/publishing/media-insights', () => ({ listMedia: async () => [] }));
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  let n = 0;
  const id = (p: string) => `${p}${++n}`;
  const match = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => (typeof v === 'object' && v !== null && 'startsWith' in v ? String(row[k]).startsWith((v as { startsWith: string }).startsWith) : row[k] === v));
  const prisma = {
    workspace: { upsert: async () => ({ id: 'ws1' }) },
    brand: { findUnique: async () => s.brand },
    post: { findMany: async () => s.posts, create: async () => (s.writes.post++, {}) },
    publication: { create: async () => (s.writes.publication++, {}) },
    calendarEntry: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.entries.filter((e) => match(e, where)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.entries.find((e) => match(e, where)) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => Object.assign(s.entries.find((e) => e.id === where.id)!, data),
      create: async ({ data }: { data: Row }) => {
        if (s.entries.some((e) => e.date === data.date && e.slot === data.slot)) throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = { ...data, id: id('entry') } as Row;
        s.entries.push(row);
        return row;
      }
    },
    agentSuggestion: {
      create: async ({ data }: { data: Row }) => {
        const row = { ...data, id: id('sug'), calendarEntryId: null, createdAt: new Date('2026-12-17T12:00:00Z') } as Row;
        s.suggestions.push(row);
        return row;
      },
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.filter((r) => match(r, where)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.find((r) => match(r, where)) ?? null,
      findFirstOrThrow: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.find((r) => match(r, where))!,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => Object.assign(s.suggestions.find((r) => r.id === where.id)!, data),
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = s.suggestions.filter((r) => match(r, where));
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      }
    },
    $transaction: async (arg: unknown) => (typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as Promise<unknown>[]))
  };
  return { getPrisma: () => prisma };
});

import { GET, POST } from '@/app/api/agentes/estrategista/route';
import { PATCH } from '@/app/api/agentes/estrategista/[id]/route';

const brandRow = { profile: JSON.stringify({ nome: 'Intercert', segmento: 'Certificação digital' }), logo: '', logoClara: '' };
const post = (body: unknown) => new Request('http://x/api/agentes/estrategista', { method: 'POST', body: JSON.stringify(body) });
const patch = (id: string, body: unknown) => PATCH(new Request(`http://x/api/agentes/estrategista/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const read = async (res: Response) => JSON.parse(await res.text()) as Record<string, unknown>;

// o mês seguinte ao de hoje, para os dias nunca estarem no passado
const MONTH = (() => {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
})();
const prop = (day: string, tema: string, over: Record<string, unknown> = {}) => ({ data: `${MONTH}-${day}`, tema, formato: 'feed', objetivo: 'Engajar', ocasiao: '', justificativa: 'Faz sentido.', ...over });
const aiAnswers = (propostas: unknown[]) => h.complete.mockResolvedValue({ text: JSON.stringify({ propostas }), provider: 'claude', model: 'modelo-teste' });

beforeEach(() => {
  Object.assign(h.state, { brand: brandRow, entries: [], suggestions: [], posts: [{ id: 'p', titulo: 'Tema de um post antigo' }], writes: { post: 0, publication: 0 } });
  h.complete.mockReset();
});

const NO_SECRETS = /SEGREDO/;

describe('POST /api/agentes/estrategista', () => {
  it('grava as propostas válidas como sugerida, numa rodada nova, e devolve a lista sem chaves', async () => {
    aiAnswers([prop('05', 'Tema A'), prop('12', 'Tema B', { formato: 'Reels' }), prop('40', 'Data impossível')]);
    const res = await POST(post({ mes: MONTH, quantidade: 4 }));
    const text = await res.text();
    const body = JSON.parse(text) as { sugestoes: Array<Record<string, unknown>>; descartadas: number };
    expect(body.sugestoes).toHaveLength(2);
    expect(body.descartadas).toBe(1);
    expect(body.sugestoes.map((s) => [s.date, s.formato, s.status])).toEqual([[`${MONTH}-05`, 'feed', 'sugerida'], [`${MONTH}-12`, 'reel', 'sugerida']]);
    expect(new Set(body.sugestoes.map((s) => s.batchId)).size).toBe(1);
    expect(text).not.toMatch(NO_SECRETS);
    expect(h.complete.mock.calls[0][0]).toMatchObject({ task: 'pauta-mensal', workspaceId: 'ws1', json: true });
    // AD-8: o agente só sugere
    expect(h.state.entries).toHaveLength(0);
    expect(h.state.writes).toEqual({ post: 0, publication: 0 });
  });

  it('cada pedido abre uma rodada nova', async () => {
    aiAnswers([prop('05', 'Tema A')]);
    const a = (await read(await POST(post({ mes: MONTH })))) as { sugestoes: Array<{ batchId: string }> };
    aiAnswers([prop('06', 'Tema B')]);
    const b = (await read(await POST(post({ mes: MONTH })))) as { sugestoes: Array<{ batchId: string }> };
    expect(a.sugestoes[0].batchId).not.toBe(b.sugestoes[0].batchId);
  });

  it('o prompt leva a marca, o calendário e os temas recentes; dia ocupado não vira sugestão', async () => {
    h.state.entries.push({ id: 'e1', workspaceId: 'ws1', date: `${MONTH}-05`, slot: 1, ocasioes: JSON.stringify(['Dia importante']), objetivo: 'já planejado', detalhes: '', status: 'pendente' });
    aiAnswers([prop('05', 'No dia ocupado'), prop('06', 'No dia livre')]);
    const body = await read(await POST(post({ mes: MONTH })));
    expect((body.sugestoes as unknown[]).length).toBe(1);
    const user = h.complete.mock.calls[0][0].user as string;
    expect(user).toContain('Intercert');
    expect(user).toContain('Dia importante');
    expect(user).toContain('Tema de um post antigo');
  });

  it('sem marca configurada devolve erro claro e não chama a IA', async () => {
    h.state.brand = null;
    const res = await POST(post({ mes: MONTH }));
    const body = await read(res);
    expect(String(body.error)).toContain('identidade da marca');
    expect(h.complete).not.toHaveBeenCalled();
  });

  it('pedido ruim: mês errado e quantidade fora de 4 a 30', async () => {
    expect(String((await read(await POST(post({ mes: '2027' })))).error)).toContain('AAAA-MM');
    expect(String((await read(await POST(post({ mes: MONTH, quantidade: 31 })))).error)).toContain('4 a 30');
    expect(String((await read(await POST(post({ mes: MONTH, provider: 'x' })))).error)).toContain('Modelo de IA inválido');
    expect(h.complete).not.toHaveBeenCalled();
  });

  it('IA que falha vira erro em português, sem o texto do provedor nem a chave', async () => {
    h.complete.mockRejectedValue(new Error('401 invalid x-api-key sk-ant-SEGREDO-claude-789'));
    const text = await (await POST(post({ mes: MONTH }))).text();
    expect(JSON.parse(text).error).toContain('A IA não conseguiu montar a pauta');
    expect(text).not.toMatch(NO_SECRETS);
    expect(h.state.suggestions).toHaveLength(0);
  });
});

describe('GET /api/agentes/estrategista', () => {
  it('lista as sugestões do mês e exige o mês', async () => {
    aiAnswers([prop('05', 'Tema A')]);
    await (await POST(post({ mes: MONTH }))).text();
    const res = await GET(new Request(`http://x/api/agentes/estrategista?mes=${MONTH}`));
    const text = await res.text();
    expect((JSON.parse(text).sugestoes as unknown[]).length).toBe(1);
    expect(text).not.toMatch(NO_SECRETS);
    const bad = await GET(new Request('http://x/api/agentes/estrategista'));
    expect(bad.status).toBe(400);
  });
});

describe('PATCH /api/agentes/estrategista/[id]', () => {
  async function suggestion(day = '05') {
    aiAnswers([prop(day, `Tema ${day}`)]);
    return ((await read(await POST(post({ mes: MONTH })))).sugestoes as Array<{ id: string }>)[0].id;
  }

  it('aprovar cria só o rascunho no calendário e liga a sugestão', async () => {
    const id = await suggestion();
    const res = await patch(id, { acao: 'aprovar' });
    const text = await res.text();
    const body = JSON.parse(text) as { sugestao: { status: string; calendarEntryId: string } };
    expect(res.status).toBe(200);
    expect(body.sugestao.status).toBe('aprovada');
    expect(h.state.entries).toHaveLength(1);
    expect(h.state.entries[0]).toMatchObject({ id: body.sugestao.calendarEntryId, date: `${MONTH}-05`, slot: 1, status: 'pendente' });
    expect(h.state.writes).toEqual({ post: 0, publication: 0 });
    expect(text).not.toMatch(NO_SECRETS);
  });

  it('editar e aprovar muda o tema, o formato, o objetivo e a data', async () => {
    const id = await suggestion();
    const res = await patch(id, { acao: 'aprovar', edicao: { tema: 'Outro tema', formato: 'story', objetivo: 'Outro objetivo', date: `${MONTH}-20` } });
    expect(res.status).toBe(200);
    expect(h.state.entries[0]).toMatchObject({ date: `${MONTH}-20`, objetivo: 'Outro objetivo' });
    expect(JSON.parse(h.state.entries[0].ocasioes as string)).toEqual(['Outro tema']);
  });

  it('dia com 2 posts devolve 409 em português e não cria nada', async () => {
    const id = await suggestion();
    for (const slot of [1, 2]) h.state.entries.push({ id: `x${slot}`, workspaceId: 'ws1', date: `${MONTH}-05`, slot, ocasioes: '[]', objetivo: 'ocupado', detalhes: '', status: 'pendente' });
    const res = await patch(id, { acao: 'aprovar' });
    expect(res.status).toBe(409);
    expect(String((await read(res)).error)).toContain('já tem 2 posts');
    expect(h.state.entries).toHaveLength(2);
    expect(h.state.suggestions[0].status).toBe('sugerida');
  });

  it('recusar não cria entrada; decidir de novo é 409; ação de publicar não existe', async () => {
    const id = await suggestion();
    expect((await patch(id, { acao: 'publicar' })).status).toBe(400);
    expect((await patch(id, { acao: 'agendar' })).status).toBe(400);
    const res = await patch(id, { acao: 'recusar' });
    expect(((await read(res)).sugestao as { status: string }).status).toBe('recusada');
    expect(h.state.entries).toHaveLength(0);
    expect((await patch(id, { acao: 'aprovar' })).status).toBe(409);
    expect((await patch('nao-existe', { acao: 'recusar' })).status).toBe(404);
  });
});
