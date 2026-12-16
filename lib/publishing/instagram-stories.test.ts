import { describe, expect, it, vi } from 'vitest';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { isFewViewers, metaStoriesProvider } from '@/lib/publishing/instagram-stories';

const TOKEN = 'EAAa-token-de-teste-' + 'y'.repeat(40);
const IG = '17841400000000001';

type Handler = (url: URL) => { status: number; body: unknown };
/** Meta simulada: cada chamada passa por `handler`, que responde pelo endereço pedido. */
function fakeMeta(handler: Handler) {
  const calls: URL[] = [];
  const fetchImpl = vi.fn(async (input: URL | string) => {
    const url = new URL(String(input));
    calls.push(url);
    const { status, body } = handler(url);
    return new Response(JSON.stringify(body), { status });
  });
  return { calls, provider: metaStoriesProvider(fetchImpl as unknown as typeof fetch) };
}

const refusal = (code: number, message: string) => ({ status: 400, body: { error: { message, code } } });
const FEW = refusal(10, '(#10) Not enough viewers for the media to show insights');
const simple = (values: Record<string, number>) => ({
  status: 200,
  body: { data: Object.entries(values).map(([name, value]) => ({ name, period: 'lifetime', values: [{ value }] })) }
});
const NAVIGATION = {
  status: 200,
  body: {
    data: [
      {
        name: 'navigation',
        total_value: {
          value: 25,
          breakdowns: [
            {
              dimension_keys: ['story_navigation_action_type'],
              results: [
                { dimension_values: ['tap_forward'], value: 19 },
                { dimension_values: ['tap_back'], value: 4 },
                { dimension_values: ['tap_exit'], value: 1 },
                { dimension_values: ['swipe_forward'], value: 1 }
              ]
            }
          ]
        }
      }
    ]
  }
};
const ALL = { reach: 120, views: 150, replies: 3, shares: 2, follows: 1, profile_visits: 7, total_interactions: 13 };

describe('listar stories', () => {
  it('lista os ativos com os campos pedidos e a data de publicação', async () => {
    const { calls, provider } = fakeMeta(() => ({
      status: 200,
      body: {
        data: [
          { id: '1', media_type: 'IMAGE', permalink: 'https://instagram.com/stories/x/1', media_url: 'https://cdn/a.jpg', caption: 'Oi', timestamp: '2026-12-16T10:00:00+0000' },
          { id: '2', media_type: 'VIDEO', thumbnail_url: 'https://cdn/t.jpg', media_url: 'https://cdn/v.mp4', timestamp: '2026-12-16T11:30:00+0000' }
        ]
      }
    }));
    const stories = await provider.listarStories(TOKEN, IG);
    expect(calls[0].pathname).toBe(`/${IG}/stories`);
    expect(calls[0].searchParams.get('fields')).toBe('id,media_type,media_product_type,permalink,thumbnail_url,media_url,caption,timestamp');
    expect(stories).toEqual([
      { mediaId: '1', tipo: 'imagem', permalink: 'https://instagram.com/stories/x/1', miniatura: 'https://cdn/a.jpg', legenda: 'Oi', publicadoEm: new Date('2026-12-16T10:00:00Z') },
      { mediaId: '2', tipo: 'video', permalink: null, miniatura: 'https://cdn/t.jpg', legenda: null, publicadoEm: new Date('2026-12-16T11:30:00Z') }
    ]);
  });

  it('ignora item sem ID ou sem data, e lista vazia é "nenhum story"', async () => {
    const { provider } = fakeMeta(() => ({ status: 200, body: { data: [{ media_type: 'IMAGE', timestamp: '2026-12-16T10:00:00+0000' }, { id: '3', timestamp: 'ontem' }] } }));
    expect(await provider.listarStories(TOKEN, IG)).toEqual([]);
    const empty = fakeMeta(() => ({ status: 200, body: { data: [] } }));
    expect(await empty.provider.listarStories(TOKEN, IG)).toEqual([]);
  });

  it('resposta sem a lista é erro 502, e o token recusado sobe com o código 190', async () => {
    await expect(fakeMeta(() => ({ status: 200, body: {} })).provider.listarStories(TOKEN, IG)).rejects.toMatchObject({ status: 502 });
    await expect(fakeMeta(() => refusal(190, `Invalid token ${TOKEN}`)).provider.listarStories(TOKEN, IG)).rejects.toMatchObject({ code: 190 });
  });
});

describe('ler os números de um story', () => {
  it('pede as métricas juntas e a navegação com o detalhamento por tipo de toque', async () => {
    const { calls, provider } = fakeMeta((url) => (url.searchParams.get('metric') === 'navigation' ? NAVIGATION : simple(ALL)));
    const result = await provider.lerInsightsStory(TOKEN, 'story1');
    expect(calls).toHaveLength(2);
    expect(calls[0].pathname).toBe('/story1/insights');
    expect(calls[0].searchParams.get('metric')).toBe('reach,views,replies,shares,follows,profile_visits,total_interactions');
    expect(calls[0].searchParams.has('breakdown')).toBe(false);
    expect(calls[1].searchParams.get('breakdown')).toBe('story_navigation_action_type');
    expect(result).toEqual({
      tipo: 'numeros',
      valores: { reach: 120, views: 150, replies: 3, shares: 2, follows: 1, profileVisits: 7, totalInteractions: 13, tapsForward: 19, tapsBack: 4, exits: 1, nextStory: 1 }
    });
  });

  it('poucos espectadores (código 10) vira o registro, não erro', async () => {
    const { calls, provider } = fakeMeta(() => FEW);
    expect(await provider.lerInsightsStory(TOKEN, 'story1')).toEqual({ tipo: 'poucos-espectadores' });
    expect(calls).toHaveLength(1);
  });

  it('o código 10 de permissão (sem a frase de poucos espectadores) continua sendo erro', async () => {
    const { provider } = fakeMeta(() => refusal(10, '(#10) Application does not have permission for this action'));
    await expect(provider.lerInsightsStory(TOKEN, 'story1')).rejects.toMatchObject({ code: 10 });
  });

  it('isFewViewers só reconhece a recusa de poucos espectadores', () => {
    expect(isFewViewers(new MetaRefusal('x', 10, '(#10) Not enough viewers for the media to show insights'))).toBe(true);
    expect(isFewViewers(new MetaRefusal('x', 10, 'sem permissão'))).toBe(false);
    expect(isFewViewers(new MetaRefusal('x', 100, 'Not enough viewers'))).toBe(false);
    expect(isFewViewers(new Error('Not enough viewers'))).toBe(false);
  });

  it('métrica recusada: tenta uma a uma, deixa nulo o que faltou e avisa', async () => {
    const { provider } = fakeMeta((url) => {
      const metric = url.searchParams.get('metric') ?? '';
      if (metric === 'navigation') return NAVIGATION;
      if (metric.includes(',')) return refusal(100, '(#100) metric views not supported');
      if (metric === 'views') return refusal(100, '(#100) metric views not supported');
      return simple({ [metric]: ALL[metric as keyof typeof ALL] });
    });
    const result = await provider.lerInsightsStory(TOKEN, 'story1');
    expect(result.tipo).toBe('numeros');
    if (result.tipo !== 'numeros') return;
    expect(result.valores.views).toBeNull();
    expect(result.valores.reach).toBe(120);
    expect(result.valores.tapsForward).toBe(19);
    expect(result.aviso).toContain('visualizações');
    expect(result.aviso).not.toContain('alcance');
  });

  it('navegação recusada: os outros números ficam e a navegação vira aviso, nunca zero', async () => {
    const { provider } = fakeMeta((url) => (url.searchParams.get('metric') === 'navigation' ? refusal(100, '(#100) navigation not supported') : simple(ALL)));
    const result = await provider.lerInsightsStory(TOKEN, 'story1');
    if (result.tipo !== 'numeros') throw new Error('esperava números');
    expect(result.valores).toMatchObject({ reach: 120, tapsForward: null, tapsBack: null, exits: null, nextStory: null });
    expect(result.aviso).toContain('navegação');
  });

  it('tipo de toque que a Meta não listou fica nulo (não vira zero)', async () => {
    const partial = { status: 200, body: { data: [{ name: 'navigation', total_value: { breakdowns: [{ results: [{ dimension_values: ['tap_exit'], value: 2 }] }] } }] } };
    const { provider } = fakeMeta((url) => (url.searchParams.get('metric') === 'navigation' ? partial : simple(ALL)));
    const result = await provider.lerInsightsStory(TOKEN, 'story1');
    if (result.tipo !== 'numeros') throw new Error('esperava números');
    expect(result.valores).toMatchObject({ exits: 2, tapsForward: null, tapsBack: null, nextStory: null });
    expect(result.aviso).toContain('toques para avançar');
  });

  it('resposta vazia da Meta: tudo nulo, sem zeros', async () => {
    const { provider } = fakeMeta(() => ({ status: 200, body: { data: [] } }));
    const result = await provider.lerInsightsStory(TOKEN, 'story1');
    if (result.tipo !== 'numeros') throw new Error('esperava números');
    expect(Object.values(result.valores).every((v) => v === null)).toBe(true);
  });

  it('token recusado sobe na hora, sem tentar métrica por métrica e sem repetir o token', async () => {
    const { calls, provider } = fakeMeta(() => refusal(190, `Session expired ${TOKEN}`));
    const error = await provider.lerInsightsStory(TOKEN, 'story1').catch((e) => e as MetaRefusal);
    expect(error).toBeInstanceOf(MetaRefusal);
    expect((error as MetaRefusal).code).toBe(190);
    expect((error as MetaRefusal).message).not.toContain(TOKEN);
    expect((error as MetaRefusal).detail).not.toContain(TOKEN);
    expect(calls).toHaveLength(1);
  });
});
