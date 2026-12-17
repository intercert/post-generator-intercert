// Teste da rota /api/agentes/analista com o banco, a leitura da conta e a IA simulados: sem rede, sem banco e sem chave de
// verdade. Confere a tarefa gravada, o reaproveitamento de 6 horas, o isolamento por empresa e que nenhuma resposta traz chave.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);

type Row = Record<string, unknown> & { id: string };

const h = vi.hoisted(() => {
  process.env.GEMINI_API_KEY = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);
  process.env.TOKEN_ENCRYPTION_KEY = 'SEGREDO-cofre-000';
  const state = {
    // A empresa padrão é a 'ws1'; com um cookie de cliente ativo vale a escolhida (outra empresa)
    cookie: null as string | null,
    tasks: [] as Row[],
    asked: [] as Array<Record<string, unknown>>,
    answer: '',
    fail: false,
    factsLoaded: 0,
    notConnected: false,
    now: new Date('2026-12-17T15:00:00Z')
  };
  return { state };
});

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (h.state.cookie ? { value: h.state.cookie } : undefined) }) }));
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  let n = 0;
  const prisma = {
    workspace: {
      upsert: async () => ({ id: 'ws1' }),
      findUnique: async ({ where }: { where: { id: string } }) => ({ id: where.id, clientProfile: { ativo: true } })
    },
    agentTask: {
      findMany: async ({ where, take }: { where: Record<string, unknown>; take: number }) =>
        s.tasks
          .filter((r) => Object.entries(where).every(([k, v]) => r[k] === v))
          .sort((a, b) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime() || b.id.localeCompare(a.id))
          .slice(0, take),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: `task${++n}`, createdAt: new Date(s.now.getTime() + n) } as Row;
        s.tasks.push(row);
        return row;
      }
    }
  };
  return { getPrisma: () => prisma };
});
vi.mock('@/lib/ai/complete', () => ({
  completeText: async (args: Record<string, unknown>) => {
    h.state.asked.push(args);
    if (h.state.fail) throw new Error(`falhou com a chave ${SECRET}`);
    return { text: h.state.answer, provider: args.provider, model: 'modelo-teste' };
  }
}));
vi.mock('@/lib/agents/analyst-server', async () => {
  const { ApiError } = await import('@/lib/api-error');
  const { bundleOf } = await import('@/lib/agents/analyst-test-data');
  return {
    loadAnalystFacts: async (_workspaceId: string, period: '7d' | '30d' | '90d') => {
      h.state.factsLoaded++;
      if (h.state.notConnected) throw new ApiError('Conecte o Instagram para o Analista ler os números da conta.', 409);
      return bundleOf(undefined, period);
    }
  };
});

import { GET, POST } from '@/app/api/agentes/analista/route';
import { IS_CONFIGURED } from '@/lib/ai-clients';
import type { AnalysisResponse } from '@/lib/agents/analyst-types';

const GOOD_ANSWER = JSON.stringify({
  resumo: 'Nos últimos 7 dias a conta publicou 3 posts, contra 1 antes.',
  achados: [{ titulo: 'Mais posts', evidencia: '3 posts (antes: 1)', porque: 'Pode ter ajudado nas interações.' }],
  acoes: [{ titulo: 'Mais reels', objetivo: 'Criar dois reels sobre atendimento', formato: 'reel' }]
});

const post = (body: unknown) => POST(new Request('http://localhost/api/agentes/analista', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
const get = (query: string) => GET(new Request(`http://localhost/api/agentes/analista?${query}`));

/** O corpo do POST vem com espaços de keep-alive antes do JSON. */
const read = async (res: Response) => {
  const text = await res.text();
  return { status: res.status, text, json: JSON.parse(text) as AnalysisResponse & { error?: string } };
};

beforeEach(() => {
  const s = h.state;
  s.cookie = null;
  s.tasks.length = 0;
  s.asked.length = 0;
  s.answer = GOOD_ANSWER;
  s.fail = false;
  s.factsLoaded = 0;
  s.notConnected = false;
  s.now = new Date('2026-12-17T15:00:00Z');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(s.now);
  IS_CONFIGURED.gemini = true;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('POST /api/agentes/analista', () => {
  it('analisa o período e grava uma tarefa do Analista já aprovada, da empresa certa', async () => {
    const { json, text } = await read(await post({ periodo: '7d' }));
    expect(json.error).toBeUndefined();
    expect(json.reaproveitada).toBe(false);
    expect(json.analise).toMatchObject({ parcial: false, resumo: expect.stringContaining('3 posts'), ia: { provider: 'gemini', model: 'modelo-teste' } });
    expect(json.analise?.achados).toHaveLength(1);
    expect(json.analise?.acoes[0]).toMatchObject({ objetivo: 'Criar dois reels sobre atendimento', formato: 'reel' });

    expect(h.state.tasks).toHaveLength(1);
    expect(h.state.tasks[0]).toMatchObject({ workspaceId: 'ws1', agent: 'analista', kind: 'analise', estado: 'aprovada', titulo: 'Análise dos últimos 7 dias' });
    expect(h.state.tasks[0].output).toMatchObject({ parcial: false, periodo: { id: '7d' } });
    expect(Object.keys(h.state.tasks[0].output as object).sort()).toEqual(['achados', 'acoes', 'descartados', 'fatos', 'geradaEm', 'ia', 'motivoParcial', 'parcial', 'periodo', 'resumo']);
    expect(h.state.asked[0]).toMatchObject({ task: 'analise-resultados', json: true, workspaceId: 'ws1' });
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/api[_-]?key|SEGREDO-cofre/i);
  });

  it('reaproveita a análise recente (sem ler dados nem gastar IA); forcar refaz', async () => {
    await read(await post({ periodo: '7d' }));
    const again = await read(await post({ periodo: '7d' }));
    expect(again.json.reaproveitada).toBe(true);
    expect(h.state.asked).toHaveLength(1);
    expect(h.state.factsLoaded).toBe(1);
    expect(h.state.tasks).toHaveLength(1);

    const forced = await read(await post({ periodo: '7d', forcar: true }));
    expect(forced.json.reaproveitada).toBe(false);
    expect(h.state.asked).toHaveLength(2);
    expect(h.state.tasks).toHaveLength(2);
  });

  it('cada empresa tem as suas análises: outra empresa não reaproveita nem lê as da primeira', async () => {
    await read(await post({ periodo: '7d' }));
    h.state.cookie = 'ws2';
    const other = await read(await post({ periodo: '7d' }));
    expect(other.json.reaproveitada).toBe(false);
    expect(h.state.tasks.map((t) => t.workspaceId)).toEqual(['ws1', 'ws2']);
    const latest = await read(await get('periodo=7d'));
    expect(latest.json.analise?.id).toBe(h.state.tasks[1].id);
    h.state.cookie = 'ws3';
    expect((await read(await get('periodo=7d'))).json.analise).toBeNull();
  });

  it('sem IA configurada: análise parcial só com os fatos, sem chamar a IA, e é gravada', async () => {
    IS_CONFIGURED.gemini = false;
    IS_CONFIGURED.openai = false;
    IS_CONFIGURED.claude = false;
    try {
      const { json } = await read(await post({ periodo: '30d' }));
      expect(json.analise).toMatchObject({ parcial: true, achados: [], acoes: [], ia: null });
      expect(json.analise?.motivoParcial).toContain('Nenhuma IA');
      expect(h.state.asked).toHaveLength(0);
      expect(h.state.tasks).toHaveLength(1);
    } finally {
      IS_CONFIGURED.gemini = true;
      IS_CONFIGURED.openai = Boolean(process.env.OPENAI_API_KEY);
      IS_CONFIGURED.claude = Boolean(process.env.ANTHROPIC_API_KEY);
    }
  });

  it('IA que falha: análise parcial, sem o erro nem a chave na resposta nem no que foi gravado', async () => {
    h.state.fail = true;
    const { json, text } = await read(await post({ periodo: '7d' }));
    expect(json.analise?.parcial).toBe(true);
    expect(text).not.toContain(SECRET);
    expect(JSON.stringify(h.state.tasks)).not.toContain(SECRET);
  });

  it('IA que inventa número: o achado some e a análise sai parcial', async () => {
    h.state.answer = JSON.stringify({ resumo: 'Alcance de 9.999.', achados: [{ titulo: 'x', evidencia: '9.999 pessoas', porque: 'Pode ter sido sorte.' }], acoes: [] });
    const { json, text } = await read(await post({ periodo: '7d' }));
    expect(json.analise).toMatchObject({ parcial: true, achados: [] });
    expect(text).not.toContain('9.999');
  });

  it('período inválido é 400 no corpo; conta desconectada é 409 no corpo e não grava nada', async () => {
    expect((await read(await post({ periodo: '15d' }))).json.error).toContain('Período inválido');
    expect((await read(await post({}))).json.error).toContain('Período inválido');
    h.state.notConnected = true;
    expect((await read(await post({ periodo: '7d' }))).json.error).toContain('Conecte o Instagram');
    expect(h.state.tasks).toHaveLength(0);
  });
});

describe('GET /api/agentes/analista', () => {
  it('sem análise, devolve nulo (sem chamar a IA nem ler a conta)', async () => {
    const { status, json } = await read(await get('periodo=30d'));
    expect(status).toBe(200);
    expect(json).toEqual({ analise: null, desatualizada: false });
    expect(h.state.asked).toHaveLength(0);
    expect(h.state.factsLoaded).toBe(0);
  });

  it('devolve a última análise do período e a da janela exata', async () => {
    await read(await post({ periodo: '7d' }));
    const byPeriod = await read(await get('periodo=7d'));
    expect(byPeriod.json.analise?.periodo.id).toBe('7d');
    expect(h.state.asked).toHaveLength(1);
    const { desde, ate } = byPeriod.json.analise!.periodo;
    expect((await read(await get(`desde=${desde}&ate=${ate}`))).json.analise?.id).toBe(byPeriod.json.analise?.id);
    expect((await read(await get('desde=2020-01-01&ate=2020-01-07'))).json.analise).toBeNull();
    expect((await read(await get('periodo=30d'))).json.analise).toBeNull();
  });

  it('parâmetros inválidos são 400', async () => {
    expect((await read(await get('periodo=15d'))).status).toBe(400);
    expect((await read(await get(''))).status).toBe(400);
    expect((await read(await get('desde=2026-12-01'))).status).toBe(400);
    expect((await read(await get('desde=2026-02-30&ate=2026-03-01'))).status).toBe(400);
  });

  it('a resposta nunca traz chave nem token', async () => {
    await read(await post({ periodo: '7d' }));
    const { text } = await read(await get('periodo=7d'));
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/api[_-]?key|SEGREDO|EAA[A-Za-z0-9]{10,}/i);
  });
});
