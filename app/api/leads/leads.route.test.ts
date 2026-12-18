// Testes das rotas /api/leads com o repositório simulado (sem banco, sem rede, sem chave) e o funil de mentira.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import { memoryLeadRepo } from '@/lib/leads/lead-repo';
import type { LeadSummary, LeadView } from '@/lib/leads/lead-types';

const h = vi.hoisted(() => ({
  state: {
    ws: 'ws-a',
    repo: null as unknown as ReturnType<typeof import('@/lib/leads/lead-repo').memoryLeadRepo>,
    funnels: [] as Array<{ ws: string; id: string; pecas: Array<{ id: string }> }>,
    fail: null as null | Error
  }
}));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.state.ws }));
vi.mock('@/lib/leads/lead-repo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/leads/lead-repo')>()),
  prismaLeadRepo: async () => {
    if (h.state.fail) throw h.state.fail;
    return h.state.repo;
  }
}));
vi.mock('@/lib/agents/funnel-server', () => ({
  lazyFunnelRepo: (): Pick<FunnelRepo, 'find'> => ({
    async find(ws: string, id: string) {
      return (h.state.funnels.find((f) => f.ws === ws && f.id === id) ?? null) as never;
    }
  })
}));

import { DELETE, PATCH } from '@/app/api/leads/[id]/route';
import { GET, POST } from '@/app/api/leads/route';

type Json = { error?: string; lead?: LeadView; leads?: LeadView[]; resumo?: LeadSummary; ok?: boolean };
const json = (method: string, body?: unknown) => ({ method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const call = async (res: Response): Promise<{ status: number; json: Json }> => ({ status: res.status, json: (await res.json()) as Json });
const get = (query = '') => GET(new Request(`http://localhost/api/leads${query}`)).then(call);
const post = (body: unknown) => POST(new Request('http://localhost/api/leads', json('POST', body))).then(call);
const patch = (id: string, body: unknown) => PATCH(new Request(`http://localhost/api/leads/${id}`, json('PATCH', body)), ctx(id)).then(call);
const del = (id: string) => DELETE(new Request(`http://localhost/api/leads/${id}`, { method: 'DELETE' }), ctx(id)).then(call);

beforeEach(() => {
  h.state.ws = 'ws-a';
  h.state.repo = memoryLeadRepo(() => new Date('2026-12-17T12:00:00Z'));
  h.state.funnels = [{ ws: 'ws-a', id: 'f1', pecas: [{ id: 'p1' }, { id: 'p2' }] }, { ws: 'ws-b', id: 'fb', pecas: [{ id: 'pb' }] }];
  h.state.fail = null;
});

describe('POST /api/leads', () => {
  it('cadastra um lead novo no estágio "novo" e devolve a ficha', async () => {
    const r = await post({ lead: { nome: 'Maria Silva', contato: 'maria@x.com', valorCentavos: 250000 } });
    expect(r.status).toBe(201);
    expect(r.json.lead).toMatchObject({ nome: 'Maria Silva', estagio: 'novo', origem: 'manual', valorCentavos: 250000, funnelId: null });
    expect(h.state.repo.dump()).toHaveLength(1);
  });

  it('aceita os campos soltos no corpo', async () => {
    expect((await post({ nome: 'João' })).json.lead?.nome).toBe('João');
  });

  it('erros de validação são 400 em português e nada é gravado', async () => {
    expect(await post({ lead: { contato: 'x' } })).toEqual({ status: 400, json: { error: 'Escreva o nome do lead.' } });
    expect((await post({ lead: { nome: 'A', valorCentavos: -3 } })).status).toBe(400);
    expect((await post({ lead: { nome: 'A', origem: 'manual', funnelId: 'f1' } })).status).toBe(400);
    const bad = await POST(new Request('http://localhost/api/leads', { method: 'POST', body: 'não é json' }));
    expect(bad.status).toBe(400);
    expect(h.state.repo.dump()).toEqual([]);
  });

  it('o vínculo com funil e peça é conferido na empresa (INV-3)', async () => {
    const ok = await post({ lead: { nome: 'A', origem: 'funil', funnelId: 'f1', pieceId: 'p2' } });
    expect(ok.json.lead).toMatchObject({ funnelId: 'f1', pieceId: 'p2' });
    const other = await post({ lead: { nome: 'B', origem: 'funil', funnelId: 'fb' } });
    expect(other.status).toBe(400);
    expect(other.json.error).toMatch(/funil escolhido/);
    expect((await post({ lead: { nome: 'C', origem: 'funil', funnelId: 'f1', pieceId: 'pb' } })).json.error).toMatch(/peça/);
    expect((await post({ lead: { nome: 'D', origem: 'funil', funnelId: 'nao-existe' } })).status).toBe(400);
    expect(h.state.repo.dump()).toHaveLength(1);
  });

  it('banco fora do ar vira erro genérico sem detalhe', async () => {
    h.state.fail = new Error('senha do banco: segredo123');
    const r = await post({ lead: { nome: 'A' } });
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.json)).not.toContain('segredo123');
  });
});

describe('GET /api/leads', () => {
  beforeEach(async () => {
    const repo = h.state.repo;
    const a = await repo.create('ws-a', { nome: 'Ana', origem: 'funil', funnelId: 'f1', valorCentavos: 100000 });
    const b = await repo.create('ws-a', { nome: 'Bia', origem: 'manual', valorCentavos: 50000 });
    await repo.create('ws-a', { nome: 'Caio', origem: 'funil', funnelId: 'f1' });
    await repo.update('ws-a', a.id, { estagio: 'ganho' });
    await repo.update('ws-a', b.id, { estagio: 'perdido' });
    await repo.create('ws-b', { nome: 'Intruso', origem: 'manual' });
  });

  it('lista só os leads da empresa, com o resumo', async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.json.leads?.map((l) => l.nome).sort()).toEqual(['Ana', 'Bia', 'Caio']);
    expect(r.json.resumo).toMatchObject({ total: 3, taxaDeFechamento: 50, fechadoCentavos: 100000, emNegociacaoCentavos: null });
  });

  it('filtra por estágio (o resumo continua com todos) e por funil (resumo do funil)', async () => {
    const stage = await get('?estagio=ganho');
    expect(stage.json.leads?.map((l) => l.nome)).toEqual(['Ana']);
    expect(stage.json.resumo?.total).toBe(3);
    const funnel = await get('?funil=f1');
    expect(funnel.json.leads?.map((l) => l.nome).sort()).toEqual(['Ana', 'Caio']);
    expect(funnel.json.resumo).toMatchObject({ total: 2, taxaDeFechamento: 100 });
    expect((await get('?funil=f1&estagio=novo')).json.leads?.map((l) => l.nome)).toEqual(['Caio']);
  });

  it('estágio inválido é 400; empresa sem leads tem resumo com "sem dado"', async () => {
    expect((await get('?estagio=zzz')).status).toBe(400);
    h.state.ws = 'ws-vazia';
    const r = await get();
    expect(r.json.leads).toEqual([]);
    expect(r.json.resumo).toMatchObject({ total: 0, taxaDeFechamento: null, emNegociacaoCentavos: null, fechadoCentavos: null });
  });
});

describe('PATCH /api/leads/[id]', () => {
  it('move de estágio, edita e limpa campos', async () => {
    const { json: created } = await post({ lead: { nome: 'Ana', notas: 'ligar', proximaAcao: 'Ligar', proximaData: '2026-12-20' } });
    const id = created.lead!.id;
    const moved = await patch(id, { estagio: 'conversando' });
    expect(moved.json.lead).toMatchObject({ estagio: 'conversando', notas: 'ligar' });
    const cleared = await patch(id, { notas: null, proximaData: null, valorCentavos: 9900 });
    expect(cleared.json.lead).toMatchObject({ notas: null, proximaData: null, proximaAcao: 'Ligar', valorCentavos: 9900, estagio: 'conversando' });
  });

  it('erros: corpo vazio e estágio inválido são 400; lead que não existe é 404', async () => {
    const id = (await post({ lead: { nome: 'Ana' } })).json.lead!.id;
    expect((await patch(id, {})).status).toBe(400);
    expect((await patch(id, { estagio: 'zzz' })).status).toBe(400);
    expect(await patch('nao-existe', { estagio: 'ganho' })).toEqual({ status: 404, json: { error: 'Lead não encontrado.' } });
    expect((await patch('id com espaço;', { estagio: 'ganho' })).status).toBe(404);
  });

  it('lead de outra empresa dá 404 e continua intacto (INV-3)', async () => {
    const id = (await post({ lead: { nome: 'Ana' } })).json.lead!.id;
    h.state.ws = 'ws-b';
    expect((await patch(id, { estagio: 'ganho', nome: 'Sequestrado' })).status).toBe(404);
    expect((await del(id)).status).toBe(404);
    h.state.ws = 'ws-a';
    expect(h.state.repo.dump()[0]).toMatchObject({ nome: 'Ana', estagio: 'novo' });
  });

  it('o vínculo segue a origem: sair de "funil" limpa o funil; funil de outra empresa é recusado', async () => {
    const id = (await post({ lead: { nome: 'Ana', origem: 'funil', funnelId: 'f1', pieceId: 'p1' } })).json.lead!.id;
    expect((await patch(id, { funnelId: 'fb' })).status).toBe(400);
    expect((await patch(id, { pieceId: 'pb' })).status).toBe(400);
    expect((await patch(id, { pieceId: 'p2' })).json.lead).toMatchObject({ funnelId: 'f1', pieceId: 'p2' });
    expect((await patch(id, { origem: 'indicacao' })).json.lead).toMatchObject({ origem: 'indicacao', funnelId: null, pieceId: null });
    expect((await patch(id, { funnelId: 'f1' })).status).toBe(400);
  });
});

describe('DELETE /api/leads/[id]', () => {
  it('apaga o lead da empresa', async () => {
    const id = (await post({ lead: { nome: 'Ana' } })).json.lead!.id;
    expect(await del(id)).toEqual({ status: 200, json: { ok: true } });
    expect(h.state.repo.dump()).toEqual([]);
    expect((await del(id)).status).toBe(404);
  });
});
