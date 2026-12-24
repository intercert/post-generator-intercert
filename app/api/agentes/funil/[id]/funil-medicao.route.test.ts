// Testes das rotas de medição do funil (/resultados e /vinculo) com o banco simulado: sem rede, sem banco e sem chave.
// O Prisma simulado só sabe achar a empresa; os repositórios do funil, dos posts, dos insights e dos leads são de memória.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import type { PostLinks } from '@/lib/agents/funnel-results-link';
import type { InsightListRepo } from '@/lib/publishing/insights';
import type { LeadRepo } from '@/lib/leads/lead-repo';

const h = vi.hoisted(() => ({
  state: {
    funnels: null as unknown as FunnelRepo,
    leads: null as unknown as LeadRepo,
    insights: null as unknown as InsightListRepo,
    savedPosts: new Set<string>(),
    workspace: 'ws-1'
  }
}));

vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: h.state.workspace }) } }) }));
vi.mock('@/lib/agents/funnel-results-server', () => ({
  resultsDeps: async () => ({ funnels: h.state.funnels, insights: h.state.insights, leads: h.state.leads }),
  linkDeps: () => ({
    funnels: h.state.funnels,
    // Os posts salvos e as ligações vêm do mesmo repositório do funil, como no servidor de verdade
    posts: {
      exists: async (ws, date, slot) => ws === 'ws-1' && h.state.savedPosts.has(`${date}:${slot}`),
      linkedTo: async (ws, date, slot) => {
        for (const item of await h.state.funnels.list(ws)) {
          const f = await h.state.funnels.find(ws, item.id);
          const p = f?.pecas.find((x) => x.postDate === date && x.postSlot === slot);
          if (f && p) return { funnelId: f.id, pieceId: p.id, pieceTitulo: p.titulo, funnelTitulo: f.titulo };
        }
        return null;
      }
    } satisfies PostLinks
  })
}));

// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET as resultados } from '@/app/api/agentes/funil/[id]/resultados/route';
import { POST as vinculo } from '@/app/api/agentes/funil/[id]/vinculo/route';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import type { FunnelView } from '@/lib/agents/funnel-types';
import { memoryLeadRepo } from '@/lib/leads/lead-repo';

const WS = 'ws-1';
const post = (body?: unknown): Request => new Request('http://localhost/x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
const get = () => new Request('http://localhost/x');
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function seedFunnel(workspaceId = WS, estado: 'rascunho' | 'aprovado' | 'arquivado' = 'aprovado'): Promise<FunnelView> {
  const created = await h.state.funnels.create(workspaceId, {
    titulo: SAMPLE_FUNNEL.titulo,
    briefing: SAMPLE_FUNNEL.briefing,
    resumo: SAMPLE_FUNNEL.resumo,
    etapas: SAMPLE_FUNNEL.etapas,
    pecas: SAMPLE_FUNNEL.pecas.map((p) => ({ etapa: p.etapa, tipo: p.tipo, titulo: p.titulo, tema: p.tema, cta: p.cta, dia: p.dia }))
  });
  return (await h.state.funnels.updateMeta(workspaceId, created.id, { estado })) as FunnelView;
}

beforeEach(() => {
  h.state.funnels = memoryFunnelRepo();
  h.state.leads = memoryLeadRepo();
  h.state.insights = { list: async () => [] };
  h.state.savedPosts = new Set(['2026-12-10:1', '2026-12-11:2']);
  h.state.workspace = WS;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('GET /api/agentes/funil/[id]/resultados', () => {
  it('devolve { resultados } com as quatro etapas, o total e os leads', async () => {
    const f = await seedFunnel();
    const res = await resultados(get(), ctx(f.id));
    expect(res.status).toBe(200);
    const { resultados: r } = (await res.json()) as { resultados: { funilId: string; etapas: unknown[]; leads: { semDado: boolean }; total: { pecas: { planejadas: number } } } };
    expect(r.funilId).toBe(f.id);
    expect(r.etapas).toHaveLength(4);
    expect(r.total.pecas.planejadas).toBe(3); // reel, carrossel e story; a mensagem é peça de apoio
    expect(r.leads.semDado).toBe(true);
  });

  it('funil de outra empresa é 404 (INV-3), sem vazar nada', async () => {
    const f = await seedFunnel('ws-outra');
    const res = await resultados(get(), ctx(f.id));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Funil não encontrado.' });
  });

  it('id mal formado é 404', async () => {
    expect((await resultados(get(), ctx('../etc/passwd'))).status).toBe(404);
  });
});

describe('POST /api/agentes/funil/[id]/vinculo', () => {
  const firstInstagram = (f: FunnelView) => f.pecas.find((p) => p.tipo === 'reel')!;

  it('liga a peça do Instagram a um post que existe na empresa', async () => {
    const f = await seedFunnel();
    const peca = firstInstagram(f);
    const res = await vinculo(post({ pecaId: peca.id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { peca: { id: string; postDate: string; postSlot: number } };
    expect(body.peca).toMatchObject({ id: peca.id, postDate: '2026-12-10', postSlot: 1 });
    expect((await h.state.funnels.find(WS, f.id))!.pecas.find((p) => p.id === peca.id)!.postDate).toBe('2026-12-10');
  });

  it('ligar de novo ao mesmo post é idempotente; trocar para outro post muda o vínculo', async () => {
    const f = await seedFunnel();
    const peca = firstInstagram(f);
    expect((await vinculo(post({ pecaId: peca.id, date: '2026-12-10', slot: 1 }), ctx(f.id))).status).toBe(200);
    expect((await vinculo(post({ pecaId: peca.id, date: '2026-12-10', slot: 1 }), ctx(f.id))).status).toBe(200);
    const res = await vinculo(post({ pecaId: peca.id, date: '2026-12-11', slot: 2 }), ctx(f.id));
    expect(((await res.json()) as { peca: { postDate: string } }).peca.postDate).toBe('2026-12-11');
  });

  it('um post só pode estar ligado a uma peça: 409 em português', async () => {
    const f = await seedFunnel();
    const [a, b] = f.pecas.filter((p) => p.tipo === 'reel' || p.tipo === 'carrossel');
    expect((await vinculo(post({ pecaId: a.id, date: '2026-12-10', slot: 1 }), ctx(f.id))).status).toBe(200);
    const res = await vinculo(post({ pecaId: b.id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(409);
    const { error } = (await res.json()) as { error: string };
    expect(error).toContain('já está ligado à peça');
    expect(error).toContain(a.titulo);
    expect((await h.state.funnels.find(WS, f.id))!.pecas.find((p) => p.id === b.id)!.postDate).toBeNull();
  });

  it('o 409 vale entre funis diferentes da mesma empresa', async () => {
    const f1 = await seedFunnel();
    const f2 = await seedFunnel();
    expect((await vinculo(post({ pecaId: firstInstagram(f1).id, date: '2026-12-10', slot: 1 }), ctx(f1.id))).status).toBe(200);
    const res = await vinculo(post({ pecaId: firstInstagram(f2).id, date: '2026-12-10', slot: 1 }), ctx(f2.id));
    expect(res.status).toBe(409);
  });

  it('desligar libera o post para outra peça', async () => {
    const f = await seedFunnel();
    const [a, b] = f.pecas.filter((p) => p.tipo === 'reel' || p.tipo === 'carrossel');
    await vinculo(post({ pecaId: a.id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    const off = await vinculo(post({ pecaId: a.id, desligar: true }), ctx(f.id));
    expect(off.status).toBe(200);
    expect(((await off.json()) as { peca: { postDate: string | null; postSlot: number | null } }).peca).toMatchObject({ postDate: null, postSlot: null });
    expect((await vinculo(post({ pecaId: b.id, date: '2026-12-10', slot: 1 }), ctx(f.id))).status).toBe(200);
  });

  it('post que não existe nesta empresa é 404', async () => {
    const f = await seedFunnel();
    const res = await vinculo(post({ pecaId: firstInstagram(f).id, date: '2026-12-25', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toContain('Não há um post salvo');
  });

  it('peça de apoio não se liga a post (400)', async () => {
    const f = await seedFunnel();
    const apoio = f.pecas.find((p) => p.tipo === 'mensagem')!;
    const res = await vinculo(post({ pecaId: apoio.id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain('Só as peças do Instagram');
  });

  it('peça de outro funil é 404', async () => {
    const f1 = await seedFunnel();
    const f2 = await seedFunnel();
    const res = await vinculo(post({ pecaId: firstInstagram(f2).id, date: '2026-12-10', slot: 1 }), ctx(f1.id));
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe('Peça não encontrada neste funil.');
  });

  it('funil de outra empresa é 404 (INV-3) e nada é gravado', async () => {
    const f = await seedFunnel('ws-outra');
    const res = await vinculo(post({ pecaId: firstInstagram(f).id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(404);
    expect((await h.state.funnels.find('ws-outra', f.id))!.pecas.every((p) => p.postDate === null)).toBe(true);
  });

  it('post de outra empresa não vale: só os posts da empresa de quem pede existem', async () => {
    const f = await seedFunnel();
    h.state.workspace = 'ws-1';
    h.state.savedPosts = new Set(); // a empresa não tem nenhum post salvo (o dia 2026-12-10 é de outra)
    const res = await vinculo(post({ pecaId: firstInstagram(f).id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(404);
  });

  it('funil arquivado fica só para consulta (409)', async () => {
    const f = await seedFunnel(WS, 'arquivado');
    const res = await vinculo(post({ pecaId: firstInstagram(f).id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    expect(res.status).toBe(409);
  });

  it('corpo inválido: data, posição, mistura de ligar e desligar e JSON quebrado são 400', async () => {
    const f = await seedFunnel();
    const id = firstInstagram(f).id;
    const bad = [
      { pecaId: id, date: '2026-13-40', slot: 1 },
      { pecaId: id, date: '10/12/2026', slot: 1 },
      { pecaId: id, date: '2026-12-10', slot: 3 },
      { pecaId: id },
      { pecaId: id, date: '2026-12-10', slot: 1, desligar: true }
    ];
    for (const body of bad) expect((await vinculo(post(body), ctx(f.id))).status).toBe(400);
    expect((await vinculo(post('{quebrado'), ctx(f.id))).status).toBe(400);
    expect((await vinculo(post({ date: '2026-12-10', slot: 1 }), ctx(f.id))).status).toBe(404);
  });

  it('aceita a posição como texto ("2"), como o calendário a guarda', async () => {
    const f = await seedFunnel();
    const res = await vinculo(post({ pecaId: firstInstagram(f).id, date: '2026-12-11', slot: '2' }), ctx(f.id));
    expect(res.status).toBe(200);
  });
});

describe('os resultados refletem o vínculo', () => {
  it('liga a peça, publica o post e os números aparecem na etapa', async () => {
    const f = await seedFunnel();
    const reel = f.pecas.find((p) => p.tipo === 'reel')!;
    await vinculo(post({ pecaId: reel.id, date: '2026-12-10', slot: 1 }), ctx(f.id));
    h.state.insights = {
      list: async () => [
        {
          publicationId: 'pub-1',
          date: '2026-12-10',
          slot: 1,
          publishedAt: new Date('2026-12-10T12:00:00Z'),
          legenda: 'l',
          lastOk: { collectedAt: new Date('2026-12-12T12:00:00Z'), ok: true, motivo: null, valores: { reach: 300, saved: null, shares: null, likes: 20, comments: 4, total_interactions: 30 } },
          lastAttempt: null
        }
      ]
    };
    const res = await resultados(get(), ctx(f.id));
    const { resultados: r } = (await res.json()) as { resultados: { etapas: Array<{ etapa: string; pecas: { publicadas: number }; metricas: { reach: { total: number }; saved: { total: number | null } } }> } };
    const atracao = r.etapas.find((e) => e.etapa === 'atracao')!;
    expect(atracao.pecas.publicadas).toBe(1);
    expect(atracao.metricas.reach.total).toBe(300);
    expect(atracao.metricas.saved.total).toBeNull();
  });
});
