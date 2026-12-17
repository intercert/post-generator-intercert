import { describe, expect, it } from 'vitest';
import { topPostsFromMedia } from './top-posts';
import type { MediaPostView } from './publishing/media-view';

const post = (id: string, publishedAt: string, reach: number | null, tipo: MediaPostView['tipo'] = 'FEED'): MediaPostView => ({
  id,
  tipo,
  origem: 'instagram',
  publishedAt,
  legenda: `Post ${id}`,
  permalink: null,
  thumbnail: null,
  ultima:
    reach === null
      ? null
      : {
          collectedAt: '2026-12-16T12:00:00.000Z',
          aviso: null,
          valores: { reach, views: null, likes: null, comments: null, saved: null, shares: null, total_interactions: null } as never
        },
  tentativa: null,
  serie: []
});

const withCounts = (id: string, publishedAt: string, likes: number, comments: number): MediaPostView => ({
  ...post(id, publishedAt, null),
  contagens: { likes, comments }
});

describe('topPostsFromMedia', () => {
  const today = '2026-12-16';

  it('ordena por alcance e leva no máximo quatro', () => {
    const posts = [1, 2, 3, 4, 5].map((n) => post(`p${n}`, `2026-12-1${n}T15:00:00.000Z`, n * 100));
    const top = topPostsFromMedia(posts, '30d', today);
    expect(top.map((p) => p.id)).toEqual(['p5', 'p4', 'p3', 'p2']);
    expect(top[0]).toMatchObject({ kind: 'Feed', value: 500, metric: 'alcance' });
  });

  it('só conta posts do período e ignora os sem números', () => {
    const posts = [
      post('antigo', '2026-10-01T15:00:00.000Z', 9000),
      post('semnum', '2026-12-10T15:00:00.000Z', null),
      post('zero', '2026-12-11T15:00:00.000Z', 0),
      post('ok', '2026-12-12T15:00:00.000Z', 50, 'REELS')
    ];
    const top = topPostsFromMedia(posts, '7d', today);
    expect(top.map((p) => p.id)).toEqual(['ok']);
    expect(top[0].kind).toBe('Reel');
  });

  it('sem alcance coletado, ordena por curtidas mais comentários', () => {
    const posts = [withCounts('a', '2026-12-10T15:00:00.000Z', 10, 2), withCounts('b', '2026-12-11T15:00:00.000Z', 40, 5), withCounts('c', '2026-12-12T15:00:00.000Z', 0, 0)];
    const top = topPostsFromMedia(posts, '30d', today);
    expect(top.map((p) => p.id)).toEqual(['b', 'a']);
    expect(top[0]).toMatchObject({ value: 45, metric: 'interações' });
  });
});
