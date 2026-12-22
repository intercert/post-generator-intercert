// Teste das rotas /api/anuncios com o banco (Prisma) e a Meta simulados: sem rede, sem banco e sem chave de verdade.
// Prova o que importa para o dono: os estados certos, só pedidos de leitura, uma empresa por pedido e o token nunca
// volta na resposta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encryptToken } from '@/lib/publishing/token-vault';

const TOKEN = 'EAAa-token-de-teste-' + 'k'.repeat(40);
const ACCOUNT_ID = '123456789012345';
const PIXEL_ID = '998877665544332';

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString('base64');
  const state = {
    account: null as null | Record<string, unknown>,
    config: null as null | Record<string, unknown>,
    asked: [] as string[],
    marked: [] as string[]
  };
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: {
      findFirst: async ({ where }: { where: { workspaceId: string } }) => {
        state.asked.push(where.workspaceId);
        return state.account;
      },
      updateMany: async ({ data }: { data: { estado: string } }) => {
        state.marked.push(data.estado);
        return { count: 1 };
      }
    },
    adsConfig: {
      findUnique: async ({ where }: { where: { workspaceId: string } }) => {
        state.asked.push(where.workspaceId);
        return state.config;
      },
      upsert: async ({ where, create }: { where: { workspaceId: string }; create: Record<string, unknown> }) => {
        state.asked.push(where.workspaceId);
        state.config = { adAccountId: create.adAccountId, pixelId: create.pixelId };
        return state.config;
      }
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { PUT } from '@/app/api/anuncios/config/route';
import { GET } from '@/app/api/anuncios/route';

const get = (query = '') => GET(new Request(`http://localhost/api/anuncios${query}`));
const put = (body: unknown) =>
  PUT(new Request('http://localhost/api/anuncios/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

const ROW = {
  spend: '100.00',
  impressions: '5000',
  reach: '3000',
  clicks: '200',
  inline_link_clicks: '150',
  ctr: '4',
  cpc: '0.5',
  actions: [
    { action_type: 'landing_page_view', value: '120' },
    { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '25' },
    { action_type: 'offsite_conversion.fb_pixel_add_to_cart', value: '20' },
    { action_type: 'offsite_conversion.fb_pixel_initiate_checkout', value: '10' },
    { action_type: 'offsite_conversion.fb_pixel_purchase', value: '4' },
    // O agrupado repete a mesma compra: não pode ser somado
    { action_type: 'omni_purchase', value: '4' }
  ],
  action_values: [{ action_type: 'offsite_conversion.fb_pixel_purchase', value: '500.00' }]
};

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Meta simulada: responde por caminho. `over` troca a resposta de um trecho do caminho. */
function meta(over: Record<string, (url: URL) => Response> = {}) {
  const calls: Array<{ method: string; url: URL }> = [];
  const fetchMock = vi.fn(async (url: URL, init?: RequestInit) => {
    calls.push({ method: init?.method ?? 'GET', url });
    const path = url.pathname;
    for (const [part, make] of Object.entries(over)) if (path.endsWith(part)) return make(url);
    if (path.endsWith(`/act_${ACCOUNT_ID}`)) return reply({ name: 'Conta teste', currency: 'BRL', timezone_name: 'America/Sao_Paulo', account_status: 1 });
    if (path.endsWith('/insights')) {
      const level = url.searchParams.get('level');
      if (level === 'campaign') return reply({ data: [{ campaign_id: 'c1', campaign_name: 'Fim de ano', ...ROW }] });
      if (level === 'ad') return reply({ data: [{ ad_id: 'a1', ad_name: 'Vídeo 1', campaign_name: 'Fim de ano', ...ROW }] });
      // Dia a dia: a Meta só devolve os dias com anúncio
      if (url.searchParams.get('time_increment')) return reply({ data: [{ date_start: url.searchParams.get('time_range')!.match(/\d{4}-\d{2}-\d{2}/)![0], ...ROW }] });
      return reply({ data: [ROW] });
    }
    if (path.endsWith(`/${PIXEL_ID}`)) return reply({ name: 'Pixel InterCert', last_fired_time: '2026-12-22T10:00:00-0300' });
    if (path.endsWith('/stats')) {
      return reply({
        data: [
          { aggregation: 'event_total_counts', data: [{ value: 'PageView', count: 30 }, { value: 'InitiateCheckout', count: 1 }] },
          { aggregation: 'event_total_counts', data: [{ value: 'PageView', count: 12 }] }
        ]
      });
    }
    if (path.endsWith('/me/permissions')) {
      return reply({ data: [{ permission: 'instagram_basic', status: 'granted' }, { permission: 'ads_read', status: 'declined' }] });
    }
    return reply({ error: { message: 'caminho inesperado', code: 1 } }, 400);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

const refusal = (code: number, message = 'recusado') => () => reply({ error: { message, code } }, 400);

beforeEach(() => {
  h.state.account = {
    igUserId: '17841400000000001',
    username: 'teste',
    tokenCifrado: encryptToken(TOKEN, Buffer.alloc(32, 3)),
    estado: 'conectada',
    motivo: null,
    createdAt: new Date('2026-12-14T12:00:00Z')
  };
  h.state.config = { adAccountId: ACCOUNT_ID, pixelId: PIXEL_ID };
  h.state.asked.length = 0;
  h.state.marked.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function report(query = '') {
  const res = await get(query);
  const text = await res.text();
  expect(text).not.toContain(TOKEN);
  return { status: res.status, body: JSON.parse(text) };
}

describe('GET /api/anuncios', () => {
  it('monta números, funil, campanhas, anúncios e Pixel, só com pedidos de leitura', async () => {
    const { calls } = meta();
    const { status, body } = await report('?periodo=7d');

    expect(status).toBe(200);
    expect(body.estado).toBe('ok');
    expect(body.totais).toMatchObject({
      gasto: 100,
      impressoes: 5000,
      alcance: 3000,
      cliques: 200,
      cliquesNoLink: 150,
      ctr: 4,
      custoPorClique: 0.5,
      visitas: 120,
      carrinhos: 20,
      checkouts: 10,
      compras: 4,
      conversas: 25,
      custoPorConversa: 4,
      valorCompras: 500,
      custoPorCompra: 25,
      roas: 5
    });
    expect(body.campanhas).toMatchObject([{ id: 'c1', nome: 'Fim de ano', campanha: null }]);
    expect(body.anuncios).toMatchObject([{ id: 'a1', nome: 'Vídeo 1', campanha: 'Fim de ano' }]);
    expect(body.pixel).toMatchObject({
      estado: 'ok',
      nome: 'Pixel InterCert',
      eventos: [{ nome: 'PageView', total: 42 }, { nome: 'InitiateCheckout', total: 1 }]
    });

    expect(body.dias).toHaveLength(7);
    expect(body.dias[0]).toMatchObject({ gasto: 100, conversas: 25 });
    expect(body.dias[1]).toMatchObject({ gasto: null, conversas: null });

    expect(calls.every((c) => c.method === 'GET')).toBe(true);
    expect(calls.every((c) => c.url.pathname.startsWith('/v27.0/'))).toBe(true);
    const range = JSON.parse(calls.find((c) => c.url.pathname.endsWith('/insights'))!.url.searchParams.get('time_range')!);
    expect(Date.parse(range.until) - Date.parse(range.since)).toBe(6 * 24 * 60 * 60 * 1000);
    // Tudo foi lido da empresa do pedido
    expect(new Set(h.state.asked)).toEqual(new Set(['workspace-teste']));
  });

  it('sem conta do Instagram (sem token): não fala com a Meta', async () => {
    h.state.account = null;
    const { fetchMock } = meta();
    expect((await report()).body).toEqual({ estado: 'sem-token' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sem conta de anúncios configurada: não fala com a Meta', async () => {
    h.state.config = null;
    const { fetchMock } = meta();
    expect((await report()).body).toEqual({ estado: 'sem-configuracao' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sem ads_read: diz o que falta, a partir das permissões concedidas', async () => {
    meta({ [`/act_${ACCOUNT_ID}`]: refusal(200, 'Requires ads_read permission') });
    const { body } = await report();
    expect(body).toMatchObject({ estado: 'sem-permissao', temAdsRead: false, permissoes: ['instagram_basic'] });
    expect(body.mensagem).toContain('ads_read');
    expect(h.state.marked).toEqual([]);
  });

  it('com ads_read mas sem enxergar a conta (código 100): aponta o ID e o acesso', async () => {
    meta({
      [`/act_${ACCOUNT_ID}`]: refusal(100, 'Unsupported get request'),
      '/me/permissions': () => reply({ data: [{ permission: 'ads_read', status: 'granted' }] })
    });
    const { body } = await report();
    expect(body).toMatchObject({ estado: 'sem-permissao', temAdsRead: true });
    expect(body.mensagem).toContain('Confira o ID');
  });

  it('token recusado (190): estado próprio e a conta é marcada', async () => {
    meta({ [`/act_${ACCOUNT_ID}`]: refusal(190, 'Error validating access token: session has expired') });
    expect((await report()).body.estado).toBe('token-recusado');
    expect(h.state.marked).toEqual(['vencida']);
  });

  it.each([4, 17, 613, 80000, 80004])('limite da Meta (código %i)', async (code) => {
    meta({ '/insights': refusal(code) });
    expect((await report()).body.estado).toBe('limite');
    expect(h.state.marked).toEqual([]);
  });

  it('outro erro da Meta: mostra o texto dela e mantém a configuração para corrigir', async () => {
    meta({ '/insights': refusal(2, 'Service temporarily unavailable') });
    const { body } = await report();
    expect(body).toMatchObject({ estado: 'erro', config: { adAccountId: ACCOUNT_ID } });
    expect(body.mensagem).toContain('Service temporarily unavailable');
  });

  it('sem dados no período: totais nulos, sem zeros inventados', async () => {
    const { calls } = meta({ '/insights': () => reply({ data: [] }) });
    const { body } = await report('?periodo=hoje');
    expect(body).toMatchObject({ estado: 'ok', totais: null, campanhas: [], anuncios: [] });
    expect(calls.filter((c) => c.url.pathname.endsWith('/insights'))).toHaveLength(1);
  });

  it('o que a Meta não manda fica nulo (compras, valor, ROAS)', async () => {
    meta({ '/insights': () => reply({ data: [{ campaign_id: 'c1', ad_id: 'a1', spend: '10', impressions: '100' }] }) });
    const { body } = await report();
    expect(body.totais).toMatchObject({ gasto: 10, compras: null, valorCompras: null, custoPorCompra: null, roas: null, alcance: null });
  });

  it('falha só no Pixel não derruba o resto', async () => {
    meta({ [`/${PIXEL_ID}`]: refusal(200, 'Permissions error') });
    const { body } = await report();
    expect(body.estado).toBe('ok');
    expect(body.totais.gasto).toBe(100);
    expect(body.pixel.estado).toBe('sem-permissao');
  });

  it('eventos do Pixel em formato desconhecido viram erro, não "nenhum evento"', async () => {
    meta({ '/stats': () => reply({ data: [{ data: [{ outra: 'coisa' }] }] }) });
    expect((await report()).body.pixel.estado).toBe('erro');
  });

  it('sem Pixel configurado: não pede nada do Pixel', async () => {
    h.state.config = { adAccountId: ACCOUNT_ID, pixelId: null };
    const { calls } = meta();
    expect((await report()).body.pixel).toEqual({ estado: 'sem-pixel' });
    expect(calls.some((c) => c.url.pathname.includes(PIXEL_ID))).toBe(false);
  });

  it('segue as páginas da Meta até o fim', async () => {
    meta({
      '/insights': (url) => {
        if (url.searchParams.get('level') !== 'campaign') return reply({ data: [ROW] });
        return url.searchParams.get('after')
          ? reply({ data: [{ campaign_id: 'c2', ...ROW, spend: '300' }] })
          : reply({ data: [{ campaign_id: 'c1', ...ROW }], paging: { cursors: { after: 'x' }, next: 'https://exemplo' } });
      }
    });
    const { body } = await report();
    expect(body.campanhas.map((c: { id: string }) => c.id)).toEqual(['c2', 'c1']);
    expect(body.cortado).toBe(false);
  });

  it('período inválido: 400', async () => {
    meta();
    expect((await get('?periodo=ontem')).status).toBe(400);
  });
});

describe('PUT /api/anuncios/config', () => {
  it('grava os IDs limpos, sem falar com a Meta', async () => {
    h.state.config = null;
    const { fetchMock } = meta();
    const res = await put({ adAccountId: ` act_${ACCOUNT_ID} `, pixelId: '' });
    expect(await res.json()).toEqual({ adAccountId: ACCOUNT_ID, pixelId: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([{}, { adAccountId: 'abc' }, { adAccountId: ACCOUNT_ID, pixelId: '12/../me' }])('recusa %o', async (body) => {
    h.state.config = null;
    expect((await put(body)).status).toBe(400);
    expect(h.state.config).toBeNull();
  });
});
