import { describe, expect, it } from 'vitest';
import {
  AGE_BANDS,
  ageSummary,
  dayLabel,
  filterAndSortPosts,
  heatmapPeak,
  MOCK_POSTS,
  MOCK_REPORTS,
  MOCK_STORIES,
  overviewFor,
  publishedPosts,
  reachShare,
  reportToCsv,
  storiesSummary,
  topPostsByReach,
  trendSeries
} from './painel';

describe('trendSeries', () => {
  it('é igual para a mesma semente e tem o tamanho pedido', () => {
    const a = trendSeries(10, 50, 100, 0.05, 7);
    expect(a).toEqual(trendSeries(10, 50, 100, 0.05, 7));
    expect(a).toHaveLength(10);
    expect(a.every((v) => v >= 0)).toBe(true);
  });
});

describe('dayLabel', () => {
  it('volta dias e vira o mês', () => {
    expect(dayLabel(0)).toBe('16/12');
    expect(dayLabel(16)).toBe('30/11');
    expect(dayLabel(30)).toBe('16/11');
  });
});

describe('overviewFor', () => {
  it('traz os números do desenho para 30 dias', () => {
    const o = overviewFor('30d');
    expect(o.followersGained).toBe(96);
    expect(o.reach.value).toBe('48,2 mil');
    expect(o.reach.delta).toBe('+12%');
    expect(o.kpis.map((k) => k.id)).toEqual(['interacoes', 'seguidores', 'toques']);
    expect(o.kpis[2].tone).toBe('down');
    expect(o.reach.labels).toHaveLength(5);
  });

  it('muda com o período', () => {
    expect(overviewFor('7d').followersGained).not.toBe(overviewFor('90d').followersGained);
    expect(overviewFor('7d').reach.series).toHaveLength(7);
    expect(overviewFor('90d').reach.series).toHaveLength(30);
  });
});

describe('posts de exemplo', () => {
  it('tem 18 publicados e agendados à parte', () => {
    expect(publishedPosts()).toHaveLength(18);
    expect(MOCK_POSTS.filter((p) => p.status === 'agendado').length).toBeGreaterThan(0);
  });

  it('reel só tem tempo médio e saída; os outros tipos não', () => {
    for (const p of MOCK_POSTS) {
      expect(p.watchTime !== null).toBe(p.kind === 'reel' && p.status === 'publicado');
    }
  });

  it('o primeiro por alcance é o e-CPF', () => {
    expect(topPostsByReach(4)[0].title).toBe('e-CPF na hora: 3 passos');
    expect(topPostsByReach(4)).toHaveLength(4);
  });

  it('os reels são o tipo que mais alcança', () => {
    expect(reachShare('reel')).toBeGreaterThan(reachShare('feed'));
    expect(reachShare('reel')).toBeGreaterThan(reachShare('carrossel'));
    expect(reachShare('reel') + reachShare('feed') + reachShare('carrossel')).toBeGreaterThanOrEqual(99);
  });

  it('filtra por tipo e por origem e ordena, com agendados no fim', () => {
    const reels = filterAndSortPosts(MOCK_POSTS, 'reel', 'alcance');
    expect(reels.every((p) => p.kind === 'reel')).toBe(true);
    const painel = filterAndSortPosts(MOCK_POSTS, 'painel', 'alcance');
    expect(painel.every((p) => p.origin === 'painel')).toBe(true);
    const todos = filterAndSortPosts(MOCK_POSTS, 'todos', 'recentes');
    const firstScheduled = todos.findIndex((p) => p.status === 'agendado');
    expect(todos.slice(firstScheduled).every((p) => p.status === 'agendado')).toBe(true);
    const byReach = filterAndSortPosts(MOCK_POSTS, 'todos', 'alcance').filter((p) => p.status === 'publicado');
    expect(byReach.map((p) => p.reach)).toEqual([...byReach.map((p) => p.reach)].sort((a, b) => b - a));
  });
});

describe('stories e público', () => {
  it('resume os stories', () => {
    const s = storiesSummary();
    expect(s.count).toBe(MOCK_STORIES.length);
    expect(s.exitRate).toBeGreaterThan(0);
    expect(s.bestTitle).toBe('Pergunta: dúvidas do e-CPF');
    expect(storiesSummary([]).count).toBe(0);
  });

  it('a retenção de cada story começa em 100 e só cai', () => {
    for (const s of MOCK_STORIES) {
      expect(s.retention[0]).toBe(100);
      expect([...s.retention].sort((a, b) => b - a)).toEqual(s.retention);
    }
  });

  it('as faixas de idade somam 100 e o pico é quinta às 19h', () => {
    const total = AGE_BANDS.reduce((s, b) => s + b.men + b.women, 0);
    expect(total).toBe(100);
    expect(heatmapPeak()).toEqual({ day: 'Qui', hour: '19h' });
    expect(ageSummary().menPct + ageSummary().womenPct).toBe(100);
  });
});

describe('reportToCsv', () => {
  it('gera linhas com ponto e vírgula e protege aspas', () => {
    const csv = reportToCsv({ ...MOCK_REPORTS[0], title: 'Relatório "teste"' });
    expect(csv.split('\r\n')[0]).toBe('"Relatório";"Relatório ""teste"""');
    expect(csv).toContain('"Alcance";"41,6 mil"');
  });
});
