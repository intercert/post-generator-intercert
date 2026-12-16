// Rotas /api/relatorios e /api/relatorios/csv com o banco simulado: prova o relatório só da empresa do pedido, a
// validação das datas em português, o CSV (BOM, ponto e vírgula, cabeçalhos) e que nenhuma resposta leva o token nem o
// texto cifrado dele (INV-2). Sem rede, sem banco e sem chave de API.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'EAAa-token-dos-relatorios-' + 'q'.repeat(40);
const CIFRADO = 'v1.texto-cifrado-do-token-' + 'x'.repeat(30);

const h = vi.hoisted(() => {
  const calls = { daily: [] as unknown[], media: [] as unknown[] };
  const state = { connected: true };
  const day = (d: string, reach: number | null) => ({
    day: d,
    collectedAt: new Date('2026-12-16T12:00:00Z'),
    provisional: false,
    followersCount: null,
    newFollowers: 2,
    reach,
    views: null,
    profileViews: null,
    accountsEngaged: null,
    totalInteractions: 5,
    profileLinksTaps: null,
    motivo: null
  });
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-do-pedido' }) },
    instagramAccount: {
      findFirst: async () => (state.connected ? { igUserId: 'ig-1', username: 'intercertsolucoes', tokenCifrado: CIFRADO, estado: 'conectada', motivo: null, createdAt: new Date() } : null)
    },
    accountInsightDaily: {
      findMany: async (arg: { where: { day: { gte: string; lte: string } } }) => {
        calls.daily.push(arg);
        const rows = [];
        for (let d = 1; d <= 10; d++) rows.push(day(`2026-12-${String(d).padStart(2, '0')}`, 100 + d));
        return rows.filter((r) => r.day >= arg.where.day.gte && r.day <= arg.where.day.lte);
      }
    },
    audienceSnapshot: { findFirst: async () => null },
    instagramMedia: {
      findMany: async (arg: unknown) => {
        calls.media.push(arg);
        return [
          { id: 'linha-1', tipo: 'REELS', publishedAt: new Date('2026-12-03T15:00:00Z'), legenda: 'Legenda; do "reel"', permalink: 'https://www.instagram.com/reel/abc/', thumbnailUrl: null, publicationId: null }
        ];
      }
    },
    mediaInsight: {
      findMany: async () => [
        {
          mediaRowId: 'linha-1',
          collectedAt: new Date('2026-12-10T10:00:00Z'),
          ok: true,
          motivo: null,
          reach: 777,
          views: 900,
          likes: 3,
          comments: 1,
          saved: 0,
          shares: 0,
          totalInteractions: 4,
          profileVisits: null,
          follows: null,
          avgWatchTime: null,
          totalWatchTime: null,
          skipRate: null
        }
      ]
    }
  };
  return { prisma, calls, state };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET } from '@/app/api/relatorios/route';
import { GET as GET_CSV } from '@/app/api/relatorios/csv/route';

const url = (path: string, q: Record<string, string>) => new Request(`http://localhost${path}?${new URLSearchParams(q)}`);
const campaign = { tipo: 'campanha', inicio: '2026-12-01', fim: '2026-12-10' };

beforeEach(() => {
  h.calls.daily = [];
  h.calls.media = [];
  h.state.connected = true;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T15:00:00Z'));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('GET /api/relatorios', () => {
  it('calcula o relatório de campanha da empresa do pedido, lendo o período e o anterior', async () => {
    const res = await GET(url('/api/relatorios', campaign));
    expect(res.status).toBe(200);
    const r = await res.json();
    expect(r).toMatchObject({ tipo: 'campanha', semDados: false, periodo: { inicio: '2026-12-01', fim: '2026-12-10', dias: 10 }, anterior: { inicio: '2026-11-21', fim: '2026-11-30' } });
    expect(r.conta).toEqual({ conectada: true, username: 'intercertsolucoes', estado: 'conectada' });
    // alcance de 101 a 110
    expect(r.alcance).toMatchObject({ total: 1055, anterior: null, diasComDado: 10 });
    expect(r.publicacoes).toMatchObject({ total: 1 });
    expect(r.melhorPost).toMatchObject({ id: 'linha-1', alcance: 777, tipo: 'Reel' });
    // Lê desde o início do período anterior até o fim do período, só da empresa do pedido
    expect(h.calls.daily[0]).toMatchObject({ where: { workspaceId: 'workspace-do-pedido', igUserId: 'ig-1', day: { gte: '2026-11-21', lte: '2026-12-10' } } });
    expect(h.calls.media[0]).toMatchObject({ where: { workspaceId: 'workspace-do-pedido' } });
  });

  it('nenhuma resposta leva o token nem o texto cifrado', async () => {
    const text = await (await GET(url('/api/relatorios', campaign))).text();
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain(CIFRADO);
    expect(text).not.toMatch(/token/i);
    const csv = await (await GET_CSV(url('/api/relatorios/csv', campaign))).text();
    expect(csv).not.toContain(CIFRADO);
    expect(csv).not.toMatch(/token/i);
  });

  it('conta não conectada: devolve o relatório "sem dados" e não consulta os números', async () => {
    h.state.connected = false;
    const r = await (await GET(url('/api/relatorios', campaign))).json();
    expect(r).toMatchObject({ semDados: true, conta: { conectada: false, username: null } });
    expect(h.calls.daily).toHaveLength(0);
  });

  it('período sem nenhuma linha diz que não há dados', async () => {
    const r = await (await GET(url('/api/relatorios', { tipo: 'campanha', inicio: '2026-06-01', fim: '2026-06-05' }))).json();
    expect(r.alcance.total).toBeNull();
    expect(r.dias.every((d: { alcance: number | null }) => d.alcance === null)).toBe(true);
  });

  it.each([
    [{ tipo: 'anual', inicio: '2026-12-01', fim: '2026-12-10' }, 'Tipo de relatório inválido'],
    [{ tipo: 'campanha', fim: '2026-12-10' }, 'Informe a data inicial'],
    [{ tipo: 'campanha', inicio: '2026-12-01' }, 'Informe a data final'],
    [{ tipo: 'campanha', inicio: '2026-02-30', fim: '2026-12-10' }, 'data inicial não é válida'],
    [{ tipo: 'campanha', inicio: '2026-12-10', fim: '2026-12-01' }, 'vem depois'],
    [{ tipo: 'campanha', inicio: '2026-12-10', fim: '2026-12-16' }, 'só vai até ontem'],
    [{ tipo: 'mensal', inicio: '2026-11-01', fim: '2026-11-29' }, 'primeiro ao último dia'],
    [{ tipo: 'semanal', inicio: '2026-12-01', fim: '2026-12-10' }, '7 dias']
  ])('pedido inválido %j responde 400 em português', async (q, message) => {
    for (const [handler, path] of [[GET, '/api/relatorios'], [GET_CSV, '/api/relatorios/csv']] as const) {
      const res = await handler(url(path, q));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toContain(message);
    }
    expect(h.calls.daily).toHaveLength(0);
  });
});

describe('GET /api/relatorios/csv', () => {
  it('devolve o CSV com BOM, ponto e vírgula e nome de arquivo', async () => {
    const res = await GET_CSV(url('/api/relatorios/csv', campaign));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="relatorio-campanha-2026-12-01-a-2026-12-10.csv"');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes);
    expect(csv).toContain('Indicador;Período;Período anterior;Variação (%)');
    expect(csv).toContain('Alcance total;1055;;');
    expect(csv).toContain('"Legenda; do ""reel""";03/12/2026;12h;Reel;777;4;https://www.instagram.com/reel/abc/');
    expect(csv).toContain('2026-12-10;110;5;2');
  });
});
