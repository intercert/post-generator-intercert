// Lista e números das mídias pela Meta, com o fetch simulado: sem rede, sem banco e sem chave de API.
import { describe, expect, it, vi } from 'vitest';
import { isTokenRefusal } from '@/lib/publishing/account-health';
import { LIST_MAX_PAGES, LIST_PAGE_SIZE, mediaProvider, normalizeMedia, tipoOf } from '@/lib/publishing/instagram-media';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { METRICS_BY_TIPO } from '@/lib/publishing/media-types';

const TOKEN = 'EAAa-token-das-midias-' + 'k'.repeat(40);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const refusal = (code: number, message = 'Erro da Meta', status = 400) => json({ error: { message, code } }, status);

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'm1',
  media_type: 'IMAGE',
  media_product_type: 'FEED',
  permalink: 'https://www.instagram.com/p/AAA/',
  media_url: 'https://cdn.example/foto.jpg',
  caption: 'Legenda',
  timestamp: '2026-12-10T15:00:00+0000',
  ...over
});

function urlOf(call: unknown[]): URL {
  return new URL(String(call[0]));
}

describe('tipo e normalização', () => {
  it('reel pelo produto, carrossel pelo tipo, o resto é feed, story fica de fora', () => {
    expect(tipoOf('VIDEO', 'REELS')).toBe('REELS');
    expect(tipoOf('CAROUSEL_ALBUM', 'FEED')).toBe('CAROUSEL');
    expect(tipoOf('IMAGE', 'FEED')).toBe('FEED');
    expect(tipoOf('VIDEO', 'FEED')).toBe('FEED');
    expect(tipoOf('IMAGE', null)).toBe('FEED');
    expect(tipoOf('IMAGE', 'STORY')).toBeNull();
  });

  it('lê curtidas e comentários da listagem; ausente ou inválido vira nulo, nunca zero', () => {
    expect(normalizeMedia(raw({ like_count: 12, comments_count: 3 }))).toMatchObject({ likeCount: 12, commentCount: 3 });
    expect(normalizeMedia(raw({ like_count: 0 }))).toMatchObject({ likeCount: 0, commentCount: null });
    expect(normalizeMedia(raw({ like_count: 'muitas', comments_count: -1 }))).toMatchObject({ likeCount: null, commentCount: null });
  });

  it('miniatura: thumbnail_url do vídeo; a imagem usa media_url; o arquivo do vídeo nunca vira miniatura', () => {
    expect(normalizeMedia(raw())?.thumbnailUrl).toBe('https://cdn.example/foto.jpg');
    const video = normalizeMedia(raw({ media_type: 'VIDEO', media_product_type: 'REELS', media_url: 'https://cdn.example/video.mp4', thumbnail_url: 'https://cdn.example/capa.jpg' }));
    expect(video).toMatchObject({ tipo: 'REELS', thumbnailUrl: 'https://cdn.example/capa.jpg' });
    expect(normalizeMedia(raw({ media_type: 'VIDEO', media_url: 'https://cdn.example/video.mp4' }))?.thumbnailUrl).toBeNull();
  });

  it('descarta o que não tem ID ou data válida e os stories', () => {
    expect(normalizeMedia(raw({ id: undefined }))).toBeNull();
    expect(normalizeMedia(raw({ timestamp: 'ontem' }))).toBeNull();
    expect(normalizeMedia(raw({ media_product_type: 'STORY' }))).toBeNull();
    expect(normalizeMedia(raw())).toMatchObject({ mediaId: 'm1', tipo: 'FEED', legenda: 'Legenda', publishedAt: new Date('2026-12-10T15:00:00Z') });
  });
});

describe('listar mídias (E10-REQ-01)', () => {
  it('pede os campos certos e pagina pelo cursor, nunca pela URL de next (que traz o token)', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: [raw({ id: 'a' }), raw({ id: 'b', media_type: 'CAROUSEL_ALBUM' })], paging: { cursors: { after: 'CURSOR1' }, next: `https://graph.facebook.com/x?access_token=${TOKEN}` } }))
      .mockResolvedValueOnce(json({ data: [raw({ id: 'c', media_type: 'VIDEO', media_product_type: 'REELS', thumbnail_url: 'https://cdn.example/capa.jpg' })], paging: { cursors: { after: 'CURSOR2' } } }));
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).listarMidias(TOKEN, '17841400000000001');
    expect(out.midias.map((m) => [m.mediaId, m.tipo])).toEqual([['a', 'FEED'], ['b', 'CAROUSEL'], ['c', 'REELS']]);
    expect(out.aviso).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = urlOf(fetchMock.mock.calls[0]);
    expect(first.pathname).toBe('/17841400000000001/media');
    expect(first.searchParams.get('fields')).toBe('id,media_type,media_product_type,permalink,thumbnail_url,media_url,caption,timestamp,like_count,comments_count');
    expect(first.searchParams.get('limit')).toBe(String(LIST_PAGE_SIZE));
    expect(first.searchParams.get('after')).toBeNull();
    const second = urlOf(fetchMock.mock.calls[1]);
    expect(second.searchParams.get('after')).toBe('CURSOR1');
    expect(second.host).toBe('graph.facebook.com');
  });

  it('para quando a Meta não manda mais páginas, no limite de páginas e sem repetir mídia', async () => {
    const forever = vi.fn(async () => json({ data: [raw({ id: 'mesma' })], paging: { cursors: { after: `C${Math.random()}` }, next: 'https://x' } }));
    const out = await mediaProvider(forever as unknown as typeof fetch).listarMidias(TOKEN, '1');
    expect(forever).toHaveBeenCalledTimes(LIST_MAX_PAGES);
    expect(out.midias).toHaveLength(1);

    const same = vi.fn(async () => json({ data: [raw()], paging: { cursors: { after: 'IGUAL' }, next: 'https://x' } }));
    await mediaProvider(same as unknown as typeof fetch).listarMidias(TOKEN, '1');
    expect(same).toHaveBeenCalledTimes(2);
  });

  it('erro numa página depois da primeira: fica o que veio, com aviso; na primeira, o erro sobe', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: [raw({ id: 'a' })], paging: { cursors: { after: 'C1' }, next: 'https://x' } }))
      .mockResolvedValueOnce(refusal(1, 'Please reduce the amount of data'));
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).listarMidias(TOKEN, '1');
    expect(out.midias).toHaveLength(1);
    expect(out.aviso).toContain('incompleta');

    const first = vi.fn(async () => refusal(100, 'Unsupported get request'));
    await expect(mediaProvider(first as unknown as typeof fetch).listarMidias(TOKEN, '1')).rejects.toBeInstanceOf(MetaRefusal);
  });

  it('token recusado (190) em qualquer página sobe, para a conta ser marcada', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: [raw()], paging: { cursors: { after: 'C1' }, next: 'https://x' } }))
      .mockResolvedValueOnce(refusal(190, 'Error validating access token: Session has expired', 401));
    const error = await mediaProvider(fetchMock as unknown as typeof fetch).listarMidias(TOKEN, '1').catch((e: unknown) => e);
    expect(isTokenRefusal(error)).toBe(true);
  });

  it('o token nunca aparece na mensagem de erro', async () => {
    const fetchMock = vi.fn(async () => refusal(100, `Falhou com ${TOKEN}`));
    const error = (await mediaProvider(fetchMock as unknown as typeof fetch).listarMidias(TOKEN, '1').catch((e: unknown) => e)) as Error;
    expect(error.message).not.toContain(TOKEN);
  });
});

const body = (names: string[], value = (n: string, i: number) => i + 1) => ({
  data: names.map((name, i) => ({ name, period: 'lifetime', values: [{ value: value(name, i) }], title: name, id: `m1/insights/${name}/lifetime` }))
});

describe('números por tipo (E10-REQ-03 a E10-REQ-06)', () => {
  it('feed pede alcance, visualizações, reações, interações, visitas ao perfil e seguidores ganhos', async () => {
    const names = [...METRICS_BY_TIPO.FEED];
    const fetchMock = vi.fn(async () => json(body(names)));
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'FEED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = urlOf(fetchMock.mock.calls[0] as unknown[]);
    expect(url.pathname).toBe('/m1/insights');
    expect(url.searchParams.get('metric')).toBe('reach,views,saved,shares,likes,comments,total_interactions,profile_visits,follows');
    expect(out.aviso).toBeUndefined();
    expect(out.valores).toMatchObject({ reach: 1, views: 2, saved: 3, shares: 4, likes: 5, comments: 6, totalInteractions: 7, profileVisits: 8, follows: 9, avgWatchTime: null, totalWatchTime: null, skipRate: null });
  });

  it('reel pede também o tempo médio, o tempo total e a taxa de pulos, e não pede visitas nem seguidores', async () => {
    const names = [...METRICS_BY_TIPO.REELS];
    const fetchMock = vi.fn(async () => json(body(names, (n) => (n === 'reels_skip_rate' ? 38.5 : n === 'ig_reels_avg_watch_time' ? 19000 : 10))));
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'r1', 'REELS');
    const asked = urlOf(fetchMock.mock.calls[0] as unknown[]).searchParams.get('metric') ?? '';
    expect(asked).toContain('ig_reels_avg_watch_time,ig_reels_video_view_total_time,reels_skip_rate');
    expect(asked).not.toContain('profile_visits');
    expect(asked).not.toContain('follows');
    expect(out.valores).toMatchObject({ avgWatchTime: 19000, totalWatchTime: 10, skipRate: 38.5, profileVisits: null, follows: null });
  });

  it('zero de verdade continua zero; o que a Meta não devolveu fica nulo, com aviso dizendo o que faltou', async () => {
    const fetchMock = vi.fn(async () => json({ data: [{ name: 'reach', values: [{ value: 0 }] }, { name: 'likes', values: [{ value: 4 }] }] }));
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'FEED');
    expect(out.valores.reach).toBe(0);
    expect(out.valores.likes).toBe(4);
    expect(out.valores.views).toBeNull();
    expect(out.aviso).toContain('visualizações');
    expect(out.aviso).toContain('seguidores ganhos');
  });

  it('a Meta devolve a lista vazia (mídia nova): tudo nulo e nenhum aviso de "parte"', async () => {
    const out = await mediaProvider((async () => json({ data: [] })) as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'FEED');
    expect(Object.values(out.valores).every((v) => v === null)).toBe(true);
    expect(out.aviso).toBeUndefined();
  });

  it('métrica recusada ("em desenvolvimento" ou fora do tipo): tenta uma a uma, vira nulo e avisa', async () => {
    const fetchMock = vi.fn(async (input: URL | RequestInfo) => {
      const metric = new URL(String(input)).searchParams.get('metric') ?? '';
      if (metric.includes(',')) return refusal(100, 'metric[0] must be one of the following values');
      if (metric === 'views' || metric === 'follows') return refusal(100, `${metric} não suportada`);
      return json(body([metric], () => 7));
    });
    const out = await mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'FEED');
    // 1 chamada em lote + 9 uma a uma
    expect(fetchMock).toHaveBeenCalledTimes(1 + METRICS_BY_TIPO.FEED.length);
    expect(out.valores).toMatchObject({ reach: 7, likes: 7, profileVisits: 7, views: null, follows: null });
    expect(out.aviso).toBe('Parte dos números não veio da Meta: visualizações, seguidores ganhos.');
  });

  it('a Meta recusa todas as métricas (carrossel sem insights): o erro sobe para a coleta gravar "sem números"', async () => {
    const fetchMock = vi.fn(async () => refusal(100, 'Media posted before business account conversion'));
    await expect(mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'c1', 'CAROUSEL')).rejects.toBeInstanceOf(MetaRefusal);
  });

  it('token recusado (190) sobe na hora, sem tentar métrica por métrica', async () => {
    const fetchMock = vi.fn(async () => refusal(190, 'Invalid OAuth access token', 401));
    const error = await mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'FEED').catch((e: unknown) => e);
    expect(isTokenRefusal(error)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falta de permissão (10) também sobe sem repetir uma a uma', async () => {
    const fetchMock = vi.fn(async () => refusal(10, 'Application does not have permission'));
    await expect(mediaProvider(fetchMock as unknown as typeof fetch).lerInsightsMidia(TOKEN, 'm1', 'REELS')).rejects.toBeInstanceOf(MetaRefusal);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
