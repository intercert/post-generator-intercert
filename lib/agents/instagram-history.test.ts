import { describe, expect, it } from 'vitest';
import type { MediaPostView } from '@/lib/publishing/media-view';
import { HISTORY_LIMIT, instagramHistory } from './instagram-history';

const post = (i: number, likes: number | null): MediaPostView => ({ id: String(i), tipo: 'FEED', origem: 'instagram', publishedAt: new Date(Date.UTC(2026, 11, 1, i)).toISOString(), legenda: `Post ${i}`, permalink: null, thumbnail: null, contagens: { likes, comments: null }, ultima: null, tentativa: null, serie: [] });

describe('instagramHistory', () => {
  it('fica com os 30 mais novos e resume por formato', () => {
    const history = instagramHistory(Array.from({ length: 40 }, (_, i) => post(i, 10)), []);
    expect(history.posts).toHaveLength(HISTORY_LIMIT);
    expect(history.posts[0]).toContain('Post 39');
    expect(history.porFormato).toEqual(['Feed: 30 posts, média de 10 interações']);
  });

  it('número que não veio não vira zero', () => {
    const history = instagramHistory([post(1, null)], []);
    expect(history.posts[0]).toContain('? curtidas');
    expect(history.porFormato).toEqual(['Feed: 1 posts']);
  });
});
