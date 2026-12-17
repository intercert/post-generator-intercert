// Testes das rotas da agenda do funil com o repositório em memória: sem banco, sem rede e sem relógio (o `hoje` vem na consulta).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';

const h = vi.hoisted(() => ({ state: { ws: 'ws-a', repo: null as unknown as FunnelRepo } }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.state.ws }));
vi.mock('@/lib/agents/funnel-server', () => ({ lazyFunnelRepo: () => h.state.repo }));

import { GET } from '@/app/api/agentes/funil/agenda/route';
import { PUT } from '@/app/api/agentes/funil/[id]/inicio/route';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import type { AgendaItem, AgendaSemInicio } from '@/lib/agents/funnel-agenda';
import type { FunnelState, FunnelView } from '@/lib/agents/funnel-types';

type Json = { error?: string; itens?: AgendaItem[]; semInicio?: AgendaSemInicio[]; funil?: FunnelView };

const get = async (query: string) => {
  const res = await GET(new Request(`http://localhost/api/agentes/funil/agenda${query}`));
  return { res, json: (await res.json()) as Json };
};
const put = async (id: string, body: unknown, raw?: string) => {
  const res = await PUT(new Request('http://localhost/x', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  return { res, json: (await res.json()) as Json };
};

async function seed(ws: string, estado: FunnelState, inicio: string | null): Promise<string> {
  const f = await h.state.repo.create(ws, { titulo: `Funil ${estado}`, briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
  await h.state.repo.updateMeta(ws, f.id, { estado });
  if (inicio) await h.state.repo.setStart(ws, f.id, inicio);
  return f.id;
}

beforeEach(() => {
  h.state.ws = 'ws-a';
  h.state.repo = memoryFunnelRepo();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('GET /api/agentes/funil/agenda', () => {
  it('devolve os itens do mês e os funis aprovados sem início', async () => {
    const id = await seed('ws-a', 'aprovado', '2026-12-01');
    const sem = await seed('ws-a', 'aprovado', null);
    const { res, json } = await get('?mes=2026-12&hoje=2026-12-17');
    expect(res.status).toBe(200);
    expect(json.itens?.map((i) => [i.funnelId, i.dia, i.date])).toEqual([[id, 2, '2026-12-02'], [id, 12, '2026-12-12'], [id, 22, '2026-12-22'], [id, 29, '2026-12-29']]);
    expect(json.itens?.map((i) => i.atrasado)).toEqual([true, true, false, false]);
    expect(json.semInicio).toEqual([{ id: sem, titulo: 'Funil aprovado' }]);
  });

  it('só traz funis da empresa atual (INV-3)', async () => {
    await seed('ws-b', 'aprovado', '2026-12-01');
    await seed('ws-b', 'aprovado', null);
    const { json } = await get('?mes=2026-12&hoje=2026-12-17');
    expect(json).toEqual({ itens: [], semInicio: [] });
    h.state.ws = 'ws-b';
    expect((await get('?mes=2026-12&hoje=2026-12-17')).json.itens).toHaveLength(4);
  });

  it('rascunho e arquivado ficam de fora', async () => {
    await seed('ws-a', 'rascunho', '2026-12-01');
    await seed('ws-a', 'arquivado', '2026-12-01');
    expect((await get('?mes=2026-12&hoje=2026-12-17')).json).toEqual({ itens: [], semInicio: [] });
  });

  it('mês sem itens devolve a lista vazia com 200', async () => {
    await seed('ws-a', 'aprovado', '2026-12-01');
    const { res, json } = await get('?mes=2026-03&hoje=2026-12-17');
    expect(res.status).toBe(200);
    expect(json.itens).toEqual([]);
  });

  it('mês ou hoje inválidos: 400 em português', async () => {
    for (const q of ['', '?mes=2026-13', '?mes=dezembro', '?mes=2026-12&hoje=ontem', '?mes=2026-12&hoje=2026-02-30']) {
      const { res, json } = await get(q);
      expect(res.status, q).toBe(400);
      expect(json.error, q).toMatch(/AAAA-MM/);
    }
  });
});

describe('PUT /api/agentes/funil/[id]/inicio', () => {
  it('define o início e o funil passa a aparecer na agenda', async () => {
    const id = await seed('ws-a', 'aprovado', null);
    const { res, json } = await put(id, { inicio: '2026-12-10' });
    expect(res.status).toBe(200);
    expect(json.funil?.inicio).toBe('2026-12-10');
    const agenda = (await get('?mes=2026-12&hoje=2026-12-01')).json;
    expect(agenda.semInicio).toEqual([]);
    expect(agenda.itens?.[0]).toMatchObject({ funnelId: id, date: '2026-12-11' });
  });

  it('nulo limpa o início', async () => {
    const id = await seed('ws-a', 'aprovado', '2026-12-10');
    expect((await put(id, { inicio: null })).json.funil?.inicio).toBeNull();
  });

  it('data inválida ou campo ausente: 400, sem gravar', async () => {
    const id = await seed('ws-a', 'aprovado', null);
    for (const body of [{ inicio: '2026-02-30' }, { inicio: '10/12/2026' }, { inicio: 5 }, {}]) {
      const { res, json } = await put(id, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(json.error).toBeTruthy();
    }
    expect((await put(id, null, 'não é json')).res.status).toBe(400);
    expect((await h.state.repo.find('ws-a', id))?.inicio).toBeNull();
  });

  it('funil de outra empresa ou inexistente: 404 e nada muda (INV-3)', async () => {
    const id = await seed('ws-a', 'aprovado', null);
    h.state.ws = 'ws-b';
    expect((await put(id, { inicio: '2026-12-10' })).res.status).toBe(404);
    expect((await put('nao_existe', { inicio: '2026-12-10' })).res.status).toBe(404);
    expect((await h.state.repo.find('ws-a', id))?.inicio).toBeNull();
  });

  it('funil arquivado: 409', async () => {
    const id = await seed('ws-a', 'arquivado', null);
    const { res, json } = await put(id, { inicio: '2026-12-10' });
    expect(res.status).toBe(409);
    expect(json.error).toMatch(/arquivado/);
  });
});
