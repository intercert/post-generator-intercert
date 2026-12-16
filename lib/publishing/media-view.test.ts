import { describe, expect, it } from 'vitest';
import { EMPTY_MEDIA_VALUES, type MediaValues } from '@/lib/publishing/media-types';
import {
  brDateParts,
  cardOfMedia,
  collectedLabel,
  countSince,
  describeMediaRefresh,
  filterAndSort,
  formatWatchTime,
  httpsOrNull,
  reachShareOf,
  titleOf,
  type MediaPostView,
  type PostCard
} from '@/lib/publishing/media-view';

const card = (over: Partial<PostCard> = {}): PostCard => ({
  id: 'p',
  kind: 'feed',
  title: 'Post',
  date: '10/12/2026',
  hour: '12h',
  sortAt: Date.UTC(2026, 11, 10, 15),
  origin: 'painel',
  status: 'publicado',
  tone: 1,
  thumbnailUrl: null,
  permalink: null,
  reach: 100,
  views: 200,
  interactions: 10,
  likes: 8,
  saves: 2,
  watchTime: null,
  skipRate: null,
  evolution: [],
  evolutionLabel: '0 coletas',
  collectedAt: null,
  note: null,
  ...over
});

const NUMBERS: MediaValues = { ...EMPTY_MEDIA_VALUES, reach: 120, views: 300, likes: 40, comments: 5, saved: 7, shares: 3, totalInteractions: 55, profileVisits: 9, follows: 2 };
const view = (over: Partial<MediaPostView> = {}): MediaPostView => ({
  id: 'row1',
  tipo: 'FEED',
  origem: 'instagram',
  publishedAt: '2026-12-10T22:30:00.000Z',
  legenda: 'Primeira linha da legenda\nSegunda linha',
  permalink: 'https://www.instagram.com/p/AAA/',
  thumbnail: 'https://cdn.example/a.jpg',
  ultima: { collectedAt: '2026-12-12T13:00:00.000Z', valores: NUMBERS, aviso: null },
  tentativa: { collectedAt: '2026-12-12T13:00:00.000Z', ok: true, motivo: null },
  serie: [
    { collectedAt: '2026-12-11T13:00:00.000Z', reach: 50, interactions: 20 },
    { collectedAt: '2026-12-12T13:00:00.000Z', reach: 120, interactions: 55 }
  ],
  ...over
});

describe('filtrar e ordenar (E10-REQ-15)', () => {
  const posts = [
    card({ id: 'a', kind: 'reel', reach: 500, interactions: 30, sortAt: 3, origin: 'painel' }),
    card({ id: 'b', kind: 'feed', reach: 900, interactions: 10, sortAt: 1, origin: 'instagram' }),
    card({ id: 'c', kind: 'carrossel', reach: null, interactions: null, sortAt: 5, origin: 'painel' }),
    card({ id: 'd', kind: 'feed', reach: 0, interactions: 0, sortAt: 4, origin: 'painel' }),
    card({ id: 'e', kind: 'reel', status: 'agendado', reach: null, interactions: null, sortAt: 99 })
  ];
  const ids = (list: PostCard[]) => list.map((p) => p.id);

  it('por alcance: maior primeiro, o zero antes de quem não tem número, e agendados no fim', () => {
    expect(ids(filterAndSort(posts, 'todos', 'alcance'))).toEqual(['b', 'a', 'd', 'c', 'e']);
  });

  it('por interações e por mais recentes', () => {
    expect(ids(filterAndSort(posts, 'todos', 'interacoes'))).toEqual(['a', 'b', 'd', 'c', 'e']);
    expect(ids(filterAndSort(posts, 'todos', 'recentes'))).toEqual(['c', 'd', 'a', 'b', 'e']);
  });

  it('por tipo e por "Pelo painel"', () => {
    expect(ids(filterAndSort(posts, 'reel', 'alcance'))).toEqual(['a', 'e']);
    expect(ids(filterAndSort(posts, 'feed', 'alcance'))).toEqual(['b', 'd']);
    expect(ids(filterAndSort(posts, 'carrossel', 'alcance'))).toEqual(['c']);
    expect(ids(filterAndSort(posts, 'painel', 'recentes'))).toEqual(['c', 'd', 'a', 'e']);
  });

  it('não muda a lista de entrada', () => {
    const before = ids(posts);
    filterAndSort(posts, 'todos', 'alcance');
    expect(ids(posts)).toEqual(before);
  });

  it('empate no número: o mais recente primeiro', () => {
    const tie = [card({ id: 'x', reach: 10, sortAt: 1 }), card({ id: 'y', reach: 10, sortAt: 2 })];
    expect(ids(filterAndSort(tie, 'todos', 'alcance'))).toEqual(['y', 'x']);
  });
});

describe('resumos', () => {
  const posts = [card({ id: 'a', kind: 'reel', reach: 300 }), card({ id: 'b', kind: 'feed', reach: 100 }), card({ id: 'c', kind: 'reel', reach: null })];

  it('parte do alcance por tipo ignora quem não tem número; sem nenhum alcance devolve nulo', () => {
    expect(reachShareOf('reel', posts)).toBe(75);
    expect(reachShareOf('carrossel', posts)).toBe(0);
    expect(reachShareOf('reel', [card({ reach: null })])).toBeNull();
    expect(reachShareOf('reel', [])).toBeNull();
  });

  it('conta as publicações da janela', () => {
    const now = Date.UTC(2026, 11, 20);
    const day = 24 * 3600 * 1000;
    const list = [card({ sortAt: now - 2 * day }), card({ sortAt: now - 31 * day }), card({ sortAt: now - 5 * day, status: 'agendado' })];
    expect(countSince(list, now, 30)).toBe(1);
  });
});

describe('cartão da mídia real (E10-REQ-07, E10-REQ-12)', () => {
  it('traz os números mais recentes, o tipo, a origem, o título e a data de Brasília', () => {
    const c = cardOfMedia(view());
    expect(c).toMatchObject({
      kind: 'feed',
      origin: 'instagram',
      title: 'Primeira linha da legenda',
      date: '10/12/2026',
      hour: '19h',
      reach: 120,
      views: 300,
      interactions: 55,
      likes: 40,
      saves: 7,
      comments: 5,
      shares: 3,
      profileVisits: 9,
      follows: 2,
      evolution: [50, 120],
      evolutionLabel: '2 coletas',
      collectedAt: '12/12/2026 às 10h',
      note: null
    });
  });

  it('sem coleta com números: tudo nulo ("sem números"), nunca zero', () => {
    const c = cardOfMedia(view({ ultima: null, serie: [], tentativa: { collectedAt: '2026-12-12T13:00:00.000Z', ok: false, motivo: 'Sem números: a Meta ainda não devolveu.' } }));
    expect([c.reach, c.views, c.interactions, c.likes, c.saves, c.comments, c.shares, c.profileVisits, c.follows, c.skipRate, c.watchTime]).toEqual(Array(9).fill(null).concat([null, null]));
    expect(c.evolution).toEqual([]);
    expect(c.note).toContain('não trouxe números');
    expect(c.note).toContain('Sem números');
  });

  it('número que a Meta não deu continua nulo, e zero de verdade continua zero', () => {
    const c = cardOfMedia(view({ ultima: { collectedAt: '2026-12-12T13:00:00.000Z', valores: { ...EMPTY_MEDIA_VALUES, reach: 0, likes: 4 }, aviso: 'Parte dos números não veio da Meta: visualizações.' } }));
    expect(c.reach).toBe(0);
    expect(c.views).toBeNull();
    expect(c.note).toBe('Parte dos números não veio da Meta: visualizações.');
  });

  it('reel mostra o tempo médio (de milissegundos para segundos) e a taxa de pulos, e esconde visitas e seguidores', () => {
    const c = cardOfMedia(view({ tipo: 'REELS', ultima: { collectedAt: '2026-12-12T13:00:00.000Z', valores: { ...NUMBERS, avgWatchTime: 19400, skipRate: 38 }, aviso: null } }));
    expect(c).toMatchObject({ kind: 'reel', watchTime: '19s', skipRate: 38 });
    expect(c.profileVisits).toBeUndefined();
    expect(c.follows).toBeUndefined();
  });

  it('só aceita endereço https para miniatura e link', () => {
    expect(httpsOrNull('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
    expect(httpsOrNull('javascript:alert(1)')).toBeNull();
    expect(httpsOrNull('http://cdn.example/a.jpg')).toBeNull();
    expect(httpsOrNull(null)).toBeNull();
    const c = cardOfMedia(view({ thumbnail: 'javascript:alert(1)', permalink: 'data:text/html,x' }));
    expect(c.thumbnailUrl).toBeNull();
    expect(c.permalink).toBeNull();
  });

  it('a série do gráfico ignora coletas sem alcance', () => {
    const c = cardOfMedia(view({ serie: [{ collectedAt: 'a', reach: null, interactions: 1 }, { collectedAt: 'b', reach: 10, interactions: 1 }] }));
    expect(c.evolution).toEqual([10]);
    expect(c.evolutionLabel).toBe('1 coleta');
  });
});

describe('textos', () => {
  it('título: primeira linha com texto, cortada; sem legenda, um nome pelo tipo', () => {
    expect(titleOf('\n\n  Olá  \nresto', 'FEED')).toBe('Olá');
    expect(titleOf('x'.repeat(100), 'FEED')).toHaveLength(61);
    expect(titleOf('', 'REELS')).toBe('Reel sem legenda');
    expect(titleOf('   ', 'CAROUSEL')).toBe('Carrossel sem legenda');
  });

  it('tempo assistido', () => {
    expect(formatWatchTime(19400)).toBe('19s');
    expect(formatWatchTime(65000)).toBe('1min 05s');
    expect(formatWatchTime(0)).toBe('0s');
    expect(formatWatchTime(null)).toBeNull();
    expect(formatWatchTime(-5)).toBeNull();
  });

  it('data de Brasília (UTC-3) e a hora da coleta', () => {
    expect(brDateParts('2026-12-10T22:30:00.000Z')).toEqual({ date: '10/12/2026', hour: '19h' });
    expect(brDateParts('2026-12-11T01:00:00.000Z')).toEqual({ date: '10/12/2026', hour: '22h' });
    expect(collectedLabel('2026-12-12T13:00:00.000Z')).toBe('12/12/2026 às 10h');
  });

  it('o botão de atualizar conta o que aconteceu', () => {
    expect(describeMediaRefresh({ contas: 0 })).toContain('Conecte o Instagram');
    expect(describeMediaRefresh({ contas: 1, contasRecusadas: 1 })).toContain('recusou o token');
    expect(describeMediaRefresh({ contas: 1, coletadas: 1 })).toBe('1 post atualizado.');
    expect(describeMediaRefresh({ contas: 1, coletadas: 3, falhas: 2, adiadas: 4 })).toBe('3 posts atualizados; 2 sem números; 4 ficam para a próxima rodada.');
    expect(describeMediaRefresh({ contas: 1, coletadas: 0, listagemFalhou: 1 })).toContain('não pôde ser lida');
  });
});
