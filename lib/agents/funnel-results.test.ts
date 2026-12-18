// Testes da medição do funil: somas com dado parcial, nulos, uma coleta por publicação (a mais recente), leads e textos por
// faixa. Sem banco, rede nem chave: os repositórios são simulados.
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { buildFunnelResults, getFunnelResults, interactionBand, readBlock, summarizeLeads } from '@/lib/agents/funnel-results';
import { INSIGHTS_PERMISSION_TEXT } from '@/lib/agents/funnel-results-types';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import type { FunnelPieceView, FunnelView } from '@/lib/agents/funnel-types';
import { memoryLeadRepo } from '@/lib/leads/lead-repo';
import type { InsightListRepo, ListedInsight, ListedPost } from '@/lib/publishing/insights';
import type { InsightPostView } from '@/lib/publishing/insights-view';
import type { InsightValues } from '@/lib/publishing/types';

const WS = 'ws-1';

const piece = (over: Partial<FunnelPieceView> & Pick<FunnelPieceView, 'id' | 'etapa' | 'tipo'>): FunnelPieceView => ({
  ordem: 0,
  titulo: `Peça ${over.id}`,
  tema: 'tema',
  cta: 'cta',
  dia: 1,
  texto: null,
  requestId: null,
  postDate: null,
  postSlot: null,
  ...over
});

const funnel = (pecas: FunnelPieceView[]): FunnelView => ({
  id: 'fun_1',
  titulo: 'Funil de teste',
  estado: 'aprovado',
  briefing: { objetivo: 'o', tipo: 'leads', oferta: 'of', duracaoDias: 30, ritmo: 'normal' },
  resumo: '',
  etapas: [],
  pecas: pecas.map((p, i) => ({ ...p, ordem: i })),
  taskId: null,
  inicio: null,
  createdAt: '2026-12-17T12:00:00.000Z'
});

const values = (over: Partial<InsightValues> = {}): InsightValues => ({ reach: null, saved: null, shares: null, likes: null, comments: null, total_interactions: null, ...over });

const post = (date: string, slot: number, ultima: InsightValues | null, publishedAt = '2026-12-10T12:00:00.000Z'): InsightPostView => ({
  publicationId: `pub-${date}-${slot}-${publishedAt}`,
  date,
  slot,
  publishedAt,
  legenda: 'legenda',
  ultima: ultima ? { collectedAt: '2026-12-12T12:00:00.000Z', valores: ultima, aviso: null } : null,
  tentativa: null
});

describe('buildFunnelResults: contagens por etapa', () => {
  it('conta peças planejadas, escritas, ligadas e publicadas só do Instagram, e separa as de apoio', () => {
    const f = funnel([
      piece({ id: 'a', etapa: 'atracao', tipo: 'reel', requestId: 'req', postDate: '2026-12-10', postSlot: 1 }),
      piece({ id: 'b', etapa: 'atracao', tipo: 'feed', requestId: 'req' }),
      piece({ id: 'c', etapa: 'atracao', tipo: 'story', postDate: '2026-12-11', postSlot: 1 }),
      piece({ id: 'd', etapa: 'atracao', tipo: 'isca', texto: 'x' }),
      piece({ id: 'e', etapa: 'interesse', tipo: 'carrossel' })
    ]);
    const r = buildFunnelResults(f, [post('2026-12-10', 1, values({ reach: 100 }))], []);
    const atracao = r.etapas[0];
    expect(atracao.etapa).toBe('atracao');
    expect(atracao.pecas).toEqual({ planejadas: 3, escritas: 2, ligadas: 2, publicadas: 1, coletadas: 1 });
    expect(atracao.apoio).toBe(1);
    expect(r.etapas[1].pecas).toEqual({ planejadas: 1, escritas: 0, ligadas: 0, publicadas: 0, coletadas: 0 });
    expect(r.etapas[2].pecas.planejadas).toBe(0);
    expect(r.total.pecas).toEqual({ planejadas: 4, escritas: 2, ligadas: 2, publicadas: 1, coletadas: 1 });
    expect(r.total.apoio).toBe(1);
    expect(r.etapas.map((e) => e.etapa)).toEqual(['atracao', 'interesse', 'decisao', 'relacionamento']);
  });

  it('a situação de cada peça vai de sem ligação até publicada com números', () => {
    const f = funnel([
      piece({ id: 'sem', etapa: 'atracao', tipo: 'feed' }),
      piece({ id: 'lig', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-01', postSlot: 1 }),
      piece({ id: 'pub', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-02', postSlot: 1 }),
      piece({ id: 'num', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-03', postSlot: 2 })
    ]);
    const r = buildFunnelResults(f, [post('2026-12-02', 1, null), post('2026-12-03', 2, values({ likes: 4 }))], []);
    expect(r.etapas[0].porPeca.map((p) => [p.pecaId, p.situacao])).toEqual([
      ['sem', 'sem-ligacao'],
      ['lig', 'ligada-sem-publicacao'],
      ['pub', 'publicada-sem-coleta'],
      ['num', 'publicada-com-numeros']
    ]);
    expect(r.etapas[0].porPeca[3].valores?.likes).toBe(4);
    expect(r.etapas[0].porPeca[3].coletadoEm).toBe('2026-12-12T12:00:00.000Z');
    expect(r.etapas[0].porPeca[0].valores).toBeNull();
  });

  it('o mesmo dia em outra posição não conta: a ligação é por dia E posição', () => {
    const f = funnel([piece({ id: 'a', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-10', postSlot: 2 })]);
    const r = buildFunnelResults(f, [post('2026-12-10', 1, values({ reach: 50 }))], []);
    expect(r.etapas[0].pecas.publicadas).toBe(0);
    expect(r.etapas[0].porPeca[0].situacao).toBe('ligada-sem-publicacao');
  });
});

describe('buildFunnelResults: somas com dado parcial', () => {
  const f = funnel([
    piece({ id: 'a', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-01', postSlot: 1 }),
    piece({ id: 'b', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-02', postSlot: 1 }),
    piece({ id: 'c', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-03', postSlot: 1 })
  ]);

  it('soma só o que existe e diz de quantos posts veio e de quantos faltou', () => {
    const r = buildFunnelResults(
      f,
      [
        post('2026-12-01', 1, values({ reach: 100, likes: 10, total_interactions: 20 })),
        post('2026-12-02', 1, values({ likes: 5 })),
        post('2026-12-03', 1, null)
      ],
      []
    );
    const m = r.etapas[0].metricas;
    expect(m.reach).toEqual({ total: 100, comDado: 1, semDado: 2 });
    expect(m.likes).toEqual({ total: 15, comDado: 2, semDado: 1 });
    expect(m.total_interactions).toEqual({ total: 20, comDado: 1, semDado: 2 });
    expect(m.saved).toEqual({ total: null, comDado: 0, semDado: 3 });
    expect(r.etapas[0].pecas.coletadas).toBe(2);
  });

  it('zero verdadeiro é zero; ausente é nulo (nunca zero no lugar de "Sem dado")', () => {
    const r = buildFunnelResults(f, [post('2026-12-01', 1, values({ comments: 0 })), post('2026-12-02', 1, values({}))], []);
    // o terceiro post não tem publicação: só os 2 publicados entram na conta
    expect(r.etapas[0].metricas.comments).toEqual({ total: 0, comDado: 1, semDado: 1 });
    expect(r.etapas[0].metricas.shares.total).toBeNull();
  });

  it('a taxa de interação usa só posts que têm alcance E interações', () => {
    const r = buildFunnelResults(
      f,
      [post('2026-12-01', 1, values({ reach: 200, total_interactions: 10 })), post('2026-12-02', 1, values({ reach: 800 })), post('2026-12-03', 1, values({ total_interactions: 999 }))],
      []
    );
    // 10 ÷ 200 = 5%; o alcance do segundo e as interações do terceiro ficam de fora da taxa
    expect(r.etapas[0].taxaDeInteracao).toBeCloseTo(5);
    expect(r.etapas[0].metricas.reach.total).toBe(1000);
    expect(r.etapas[0].metricas.total_interactions.total).toBe(1009);
  });

  it('sem nenhum post com os dois números a taxa é nula', () => {
    const r = buildFunnelResults(f, [post('2026-12-01', 1, values({ reach: 200 })), post('2026-12-02', 1, values({ total_interactions: 7 }))], []);
    expect(r.etapas[0].taxaDeInteracao).toBeNull();
  });

  it('o total do funil soma as etapas', () => {
    const g = funnel([
      piece({ id: 'a', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-01', postSlot: 1 }),
      piece({ id: 'b', etapa: 'decisao', tipo: 'feed', postDate: '2026-12-02', postSlot: 1 })
    ]);
    const r = buildFunnelResults(g, [post('2026-12-01', 1, values({ reach: 100, saved: 3 })), post('2026-12-02', 1, values({ reach: 50 }))], []);
    expect(r.total.metricas.reach).toEqual({ total: 150, comDado: 2, semDado: 0 });
    expect(r.total.metricas.saved).toEqual({ total: 3, comDado: 1, semDado: 1 });
    expect(r.etapas[2].metricas.reach.total).toBe(50);
  });
});

describe('buildFunnelResults: uma coleta por publicação', () => {
  it('usa os números da coleta mais recente (a lista já traz uma por post) e a publicação mais nova do mesmo dia e posição', () => {
    const f = funnel([piece({ id: 'a', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-01', postSlot: 1 })]);
    const antiga = post('2026-12-01', 1, values({ reach: 10 }), '2026-12-01T10:00:00.000Z');
    const nova = post('2026-12-01', 1, values({ reach: 99 }), '2026-12-05T10:00:00.000Z');
    expect(buildFunnelResults(f, [antiga, nova], []).etapas[0].metricas.reach.total).toBe(99);
    expect(buildFunnelResults(f, [nova, antiga], []).etapas[0].metricas.reach.total).toBe(99);
  });

  it('não soma duas coletas do mesmo post: a lista de insights entrega só a última coleta boa', async () => {
    const insight = (reach: number, day: number): ListedInsight => ({ collectedAt: new Date(`2026-12-0${day}T12:00:00Z`), ok: true, motivo: null, valores: values({ reach }) });
    const listed: ListedPost = { publicationId: 'pub-1', date: '2026-12-01', slot: 1, publishedAt: new Date('2026-12-01T10:00:00Z'), legenda: 'x', lastOk: insight(80, 4), lastAttempt: insight(80, 4) };
    const repo: InsightListRepo = { list: async () => [listed] };
    const funnels = memoryFunnelRepo();
    const created = await funnels.create(WS, { titulo: 't', briefing: funnel([]).briefing, resumo: '', etapas: [], pecas: [{ etapa: 'atracao', tipo: 'feed', titulo: 'a', tema: 't', cta: 'c', dia: 1 }] });
    await funnels.linkPost(WS, created.id, created.pecas[0].id, { date: '2026-12-01', slot: 1 });
    const r = await getFunnelResults({ funnels, insights: repo, leads: memoryLeadRepo() }, WS, created.id);
    expect(r.total.metricas.reach).toEqual({ total: 80, comDado: 1, semDado: 0 });
  });
});

describe('permissão de insights', () => {
  const f = funnel([piece({ id: 'a', etapa: 'atracao', tipo: 'feed', postDate: '2026-12-01', postSlot: 1 })]);

  it('post coletado sem alcance marca a falta de permissão e explica', () => {
    const r = buildFunnelResults(f, [post('2026-12-01', 1, values({ likes: 8, comments: 2 }))], []);
    expect(r.faltaPermissao).toBe(true);
    expect(r.explicacaoPermissao).toBe(INSIGHTS_PERMISSION_TEXT);
    expect(r.explicacaoPermissao).toContain('permissão de insights');
    expect(r.etapas[0].leitura).toContain('A conta ainda não liberou o alcance (falta a permissão de insights).');
    expect(r.etapas[0].leitura).toContain('8 curtidas e 2 comentários');
  });

  it('com o alcance presente, não há aviso de permissão', () => {
    const r = buildFunnelResults(f, [post('2026-12-01', 1, values({ reach: 120, total_interactions: 6 }))], []);
    expect(r.faltaPermissao).toBe(false);
    expect(r.explicacaoPermissao).toBeNull();
  });

  it('sem coleta nenhuma não afirma falta de permissão: diz que os números não foram coletados', () => {
    const r = buildFunnelResults(f, [post('2026-12-01', 1, null)], []);
    expect(r.faltaPermissao).toBe(false);
    expect(r.etapas[0].leitura).toContain('os números ainda não foram coletados');
    expect(r.etapas[0].leitura).toContain('Atualizar insights');
  });
});

describe('textos de leitura por faixa', () => {
  const base = (over: Partial<Parameters<typeof readBlock>[0]['pecas']> = {}, extra: Partial<Parameters<typeof readBlock>[0]> = {}) => {
    const sums = Object.fromEntries(['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'].map((k) => [k, { total: null, comDado: 0, semDado: 0 }]));
    return { pecas: { planejadas: 3, escritas: 0, ligadas: 3, publicadas: 3, coletadas: 3, ...over }, apoio: 0, taxaDeInteracao: null, coletadosSemAlcance: 0, ...extra, metricas: { ...sums, ...(extra.metricas ?? {}) } } as unknown as Parameters<typeof readBlock>[0];
  };

  it('sem peças do Instagram', () => {
    expect(readBlock(base({ planejadas: 0, ligadas: 0, publicadas: 0, coletadas: 0 }), 'etapa')).toBe('Esta etapa não tem peças do Instagram para medir.');
    expect(readBlock(base({ planejadas: 0, ligadas: 0, publicadas: 0, coletadas: 0 }), 'funil')).toBe('O funil não tem peças do Instagram para medir.');
  });

  it('nenhuma peça ligada', () => {
    expect(readBlock(base({ ligadas: 0, publicadas: 0, coletadas: 0 }), 'etapa')).toContain('Nenhuma das 3 peças do Instagram está ligada a um post');
    expect(readBlock(base({ planejadas: 1, ligadas: 0, publicadas: 0, coletadas: 0 }), 'etapa')).toContain('A peça do Instagram ainda não está ligada');
  });

  it('ligadas mas nenhuma publicada', () => {
    expect(readBlock(base({ ligadas: 2, publicadas: 0, coletadas: 0 }), 'etapa')).toBe('2 peças estão ligadas a posts, mas nenhum deles foi publicado no Instagram pelo painel. Os números só chegam depois da publicação.');
    expect(readBlock(base({ ligadas: 1, publicadas: 0, coletadas: 0 }), 'etapa')).toContain('1 peça está ligada a um post, mas ele ainda não foi publicado');
  });

  it('as faixas da taxa de interação', () => {
    expect(interactionBand(0.4)).toBe('baixa, abaixo de 1%');
    expect(interactionBand(1)).toBe('moderada, de 1% a 3%');
    expect(interactionBand(2.9)).toBe('moderada, de 1% a 3%');
    expect(interactionBand(3)).toBe('boa, de 3% a 6%');
    expect(interactionBand(5.99)).toBe('boa, de 3% a 6%');
    expect(interactionBand(6)).toBe('alta, de 6% para cima');
  });

  it('com alcance e interações diz a taxa e a faixa, sem inventar causa', () => {
    const text = readBlock(
      base(
        {},
        {
          taxaDeInteracao: 2.5,
          metricas: { reach: { total: 4000, comDado: 3, semDado: 0 }, total_interactions: { total: 100, comDado: 3, semDado: 0 } } as never
        }
      ),
      'etapa'
    );
    expect(text).toContain('Alcance somado: 4.000.');
    expect(text).toContain('100 interações');
    expect(text).toContain('taxa de 2,5% do alcance, faixa moderada, de 1% a 3%');
    expect(text).not.toMatch(/porque|devido|por causa|culpa/i);
  });

  it('com interações mas sem alcance não calcula a taxa', () => {
    const text = readBlock(base({}, { coletadosSemAlcance: 3, metricas: { total_interactions: { total: 12, comDado: 3, semDado: 0 } } as never }), 'etapa');
    expect(text).toContain('A conta ainda não liberou o alcance');
    expect(text).toContain('Sem o alcance não dá para calcular a taxa de interação.');
  });

  it('com coleta parcial avisa quantos posts têm número', () => {
    const text = readBlock(base({ coletadas: 1 }, { metricas: { reach: { total: 10, comDado: 1, semDado: 2 } } as never }), 'etapa');
    expect(text).toContain('Só 1 de 3 posts publicados têm números coletados');
  });
});

describe('leads do funil', () => {
  const lead = (id: string, estagio: string, funnelId = 'fun_1') => ({ id, nome: id, contato: null, origem: 'funil', funnelId, pieceId: null, estagio, valorCentavos: null, notas: null, proximaAcao: null, proximaData: null, createdAt: '', updatedAt: '' }) as never;

  it('sem leads é "Sem dado", não zero de fechamento', () => {
    const r = summarizeLeads([], 'fun_1');
    expect(r.semDado).toBe(true);
    expect(r.taxaDeFechamento).toBeNull();
    expect(r.leitura).toContain('Nenhum lead cadastrado');
  });

  it('tabela ilegível (nulo) também é "Sem dado", com o motivo', () => {
    const r = summarizeLeads(null, 'fun_1');
    expect(r.semDado).toBe(true);
    expect(r.leitura).toBe('Não foi possível ler os leads agora.');
  });

  it('conta por estágio e calcula a taxa de fechamento só entre os decididos', () => {
    const r = summarizeLeads([lead('1', 'novo'), lead('2', 'conversando'), lead('3', 'ganho'), lead('4', 'ganho'), lead('5', 'perdido'), lead('6', 'ganho')], 'fun_1');
    expect(r.semDado).toBe(false);
    expect(r.total).toBe(6);
    expect(r.porEstagio).toEqual({ novo: 1, conversando: 1, proposta: 0, ganho: 3, perdido: 1 });
    expect(r.taxaDeFechamento).toBe(75);
    expect(r.leitura).toContain('Fecharam 3 de 4 leads decididos: taxa de fechamento de 75%.');
  });

  it('com leads mas ninguém decidido, a taxa é nula e o texto explica', () => {
    const r = summarizeLeads([lead('1', 'novo'), lead('2', 'proposta')], 'fun_1');
    expect(r.taxaDeFechamento).toBeNull();
    expect(r.leitura).toContain('Ninguém foi decidido ainda');
  });

  it('ignora lead de outro funil mesmo que o repositório o devolva', () => {
    const r = summarizeLeads([lead('1', 'ganho', 'outro')], 'fun_1');
    expect(r.semDado).toBe(true);
  });
});

describe('getFunnelResults', () => {
  const seed = async (workspaceId: string) => {
    const funnels = memoryFunnelRepo();
    const created = await funnels.create(workspaceId, { titulo: 't', briefing: funnel([]).briefing, resumo: '', etapas: [], pecas: [{ etapa: 'atracao', tipo: 'feed', titulo: 'a', tema: 't', cta: 'c', dia: 1 }] });
    return { funnels, created };
  };
  const noInsights: InsightListRepo = { list: async () => [] };

  it('funil de outra empresa é 404 (INV-3)', async () => {
    const { funnels, created } = await seed('ws-outra');
    await expect(getFunnelResults({ funnels, insights: noInsights, leads: memoryLeadRepo() }, WS, created.id)).rejects.toMatchObject({ status: 404 });
    await expect(getFunnelResults({ funnels, insights: noInsights, leads: memoryLeadRepo() }, WS, 'nao-existe')).rejects.toBeInstanceOf(ApiError);
  });

  it('só lê leads e insights da empresa pedida e do funil pedido', async () => {
    const { funnels, created } = await seed(WS);
    const leads = memoryLeadRepo();
    await leads.create(WS, { nome: 'Ana', origem: 'funil', funnelId: created.id });
    await leads.create('ws-outra', { nome: 'Bia', origem: 'funil', funnelId: created.id });
    await leads.create(WS, { nome: 'Caio', origem: 'funil', funnelId: 'outro-funil' });
    const asked: string[] = [];
    const insights: InsightListRepo = { list: async (ws) => (asked.push(ws), []) };
    const r = await getFunnelResults({ funnels, insights, leads }, WS, created.id);
    expect(asked).toEqual([WS]);
    expect(r.leads.total).toBe(1);
  });

  it('se a tabela de leads falhar, a medição das peças segue e os leads ficam "Sem dado"', async () => {
    const { funnels, created } = await seed(WS);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const leads = { list: async () => Promise.reject(new Error('Table Lead doesn\'t exist')) };
    const r = await getFunnelResults({ funnels, insights: noInsights, leads }, WS, created.id);
    expect(r.leads.semDado).toBe(true);
    expect(r.etapas[0].pecas.planejadas).toBe(1);
  });
});
