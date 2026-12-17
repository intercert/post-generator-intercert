import { describe, expect, it } from 'vitest';
import { basicInteractions, buildActivity } from './activity-view';
import type { MediaPostView } from './publishing/media-view';

const TODAY = '2026-12-16';

const post = (id: string, publishedAt: string, likes: number | null, comments: number | null, tipo: MediaPostView['tipo'] = 'FEED'): MediaPostView => ({
  id,
  tipo,
  origem: 'instagram',
  publishedAt,
  legenda: id,
  permalink: null,
  thumbnail: null,
  contagens: { likes, comments },
  ultima: null,
  tentativa: null,
  serie: []
});

describe('interações básicas de um post', () => {
  it('soma curtidas e comentários; sem nenhum dos dois é nulo, não zero', () => {
    expect(basicInteractions(post('a', '2026-12-10T15:00:00Z', 10, 2))).toBe(12);
    expect(basicInteractions(post('b', '2026-12-10T15:00:00Z', 10, null))).toBe(10);
    expect(basicInteractions(post('c', '2026-12-10T15:00:00Z', null, null))).toBeNull();
  });
});

describe('atividade nos posts', () => {
  it('conta publicações, tipos e interações do período contra o anterior', () => {
    const posts = [
      post('a', '2026-12-14T15:00:00Z', 10, 2, 'REELS'),
      post('b', '2026-12-12T15:00:00Z', 30, 4),
      post('c', '2026-12-03T15:00:00Z', 5, 1, 'CAROUSEL'),
      // período anterior (7d: 2026-12-02 a 2026-12-08 não, aqui 30d: 11-16 a 12-15 atual, 10-17 a 11-15 anterior)
      post('d', '2026-11-01T15:00:00Z', 20, 0)
    ];
    const a = buildActivity(posts, '30d', TODAY);
    expect(a.hasPosts).toBe(true);
    expect(a.publicados).toMatchObject({ total: 3, anterior: 1, reels: 1, feed: 1, carrosseis: 1 });
    expect(a.publicados.deltaPercent).toBe(200);
    expect(a.curtidas.total).toBe(45);
    expect(a.comentarios.total).toBe(7);
    expect(a.interacoes.total).toBe(52);
    expect(a.interacoes.deltaPercent).toBe(160);
    expect(a.interacoes.mediaPorPost).toBe(17);
    expect(a.publicados.porDia).toHaveLength(30);
  });

  it('o dia termina em São Paulo: 01h UTC ainda é o dia anterior', () => {
    const a = buildActivity([post('a', '2026-12-15T01:30:00Z', 1, 0)], '7d', TODAY);
    // 2026-12-15 01:30Z = 14/12 22:30 em São Paulo
    expect(a.publicados.porDia[a.publicados.porDia.length - 2]).toBe(1);
    expect(a.publicados.porDia[a.publicados.porDia.length - 1]).toBe(0);
  });

  it('sem curtidas nem comentários nos posts, os totais são nulos (sem dado), não zero', () => {
    const a = buildActivity([post('a', '2026-12-14T15:00:00Z', null, null)], '7d', TODAY);
    expect(a.publicados.total).toBe(1);
    expect(a.curtidas.total).toBeNull();
    expect(a.interacoes.total).toBeNull();
    expect(a.interacoes.mediaPorPost).toBeNull();
  });

  it('sem posts listados, tudo é vazio e hasPosts é falso', () => {
    const a = buildActivity([], '30d', TODAY);
    expect(a.hasPosts).toBe(false);
    expect(a.publicados.total).toBe(0);
    expect(a.horarios).toBeNull();
  });

  it('o mapa de horários aponta o dia e a faixa que mais rendem, só com 5 posts ou mais', () => {
    // Quintas às 18h-21h (UTC-3): 21h UTC
    const hot = ['2026-12-10', '2026-12-03', '2026-11-26', '2026-11-19'].map((d, i) => post(`h${i}`, `${d}T21:00:00Z`, 100, 10));
    const cold = post('c', '2026-12-08T13:00:00Z', 2, 0); // terça 10h
    const few = buildActivity(hot, '30d', TODAY);
    expect(few.horarios).toBeNull();
    const full = buildActivity([...hot, cold], '30d', TODAY);
    expect(full.horarios?.peak).toMatchObject({ day: 'Qui', dayName: 'quinta', band: '18h' });
    expect(full.horarios?.values[3][6]).toBe(4);
  });
});
