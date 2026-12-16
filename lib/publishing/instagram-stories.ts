// Stories do Instagram pela Meta: listar os stories ativos e ler os números de cada um.
// Usa a mesma chamada à Graph API dos outros provedores (meta-call.ts); o fetch é injetável para os testes.
// O token vai só no parâmetro access_token e nunca entra em mensagem de erro, aviso nem retorno.
import { ApiError } from '@/lib/api-error';
import { ACCESS_CODES, MetaRefusal, metaCall } from '@/lib/publishing/meta-call';
import { emptyStoryValues, STORY_VALUE_LABEL, type StoryValues } from '@/lib/publishing/stories-view';

/** Um story ativo como a Meta o lista. */
export interface ListedStoryMedia {
  mediaId: string;
  tipo: 'imagem' | 'video';
  permalink: string | null;
  miniatura: string | null;
  legenda: string | null;
  publicadoEm: Date;
}

export type StoryInsightsResult =
  | { tipo: 'numeros'; valores: StoryValues; /** O que faltou, em português, quando só parte dos números veio. */ aviso?: string }
  /** A Meta recusou os números porque o story tem menos de 5 espectadores (E10-REQ-10). */
  | { tipo: 'poucos-espectadores' };

export interface StoriesProvider {
  /** Os stories ativos (últimas 24 h) da conta. */
  listarStories(token: string, igUserId: string): Promise<ListedStoryMedia[]>;
  /** Os números de um story. Lança ApiError/MetaRefusal se a Meta recusar por outro motivo. */
  lerInsightsStory(token: string, mediaId: string): Promise<StoryInsightsResult>;
}

const LIST_FIELDS = 'id,media_type,media_product_type,permalink,thumbnail_url,media_url,caption,timestamp';

/** Métricas simples de story, pedidas juntas (nomes da Meta). `views` e `total_interactions` a Meta marca "em desenvolvimento". */
const SIMPLE_METRICS = ['reach', 'views', 'replies', 'shares', 'follows', 'profile_visits', 'total_interactions'] as const;
type SimpleMetric = (typeof SIMPLE_METRICS)[number];
const SIMPLE_KEY: Record<SimpleMetric, keyof StoryValues> = {
  reach: 'reach',
  views: 'views',
  replies: 'replies',
  shares: 'shares',
  follows: 'follows',
  profile_visits: 'profileVisits',
  total_interactions: 'totalInteractions'
};
/** Cada tipo de toque da navegação (dimensão `story_navigation_action_type`) e onde ele é gravado. */
const NAVIGATION_KEY: Record<string, keyof StoryValues> = {
  tap_forward: 'tapsForward',
  tap_back: 'tapsBack',
  tap_exit: 'exits',
  swipe_forward: 'nextStory'
};
const NAVIGATION_KEYS = Object.values(NAVIGATION_KEY);

type MetricItem = {
  name?: unknown;
  values?: Array<{ value?: unknown }>;
  total_value?: { value?: unknown; breakdowns?: Array<{ results?: Array<{ dimension_values?: unknown; value?: unknown }> }> };
};

function finiteInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A Meta responde (#10) "Not enough viewers..." quando o story tem menos de 5 espectadores. */
export function isFewViewers(error: unknown): boolean {
  return error instanceof MetaRefusal && error.code === 10 && /not enough viewers/i.test(error.detail);
}

/** Uma recusa que não tem a ver com a métrica (token, permissão, limite): sobe, não adianta tentar uma a uma. */
function isAccessRefusal(error: unknown): boolean {
  return !(error instanceof MetaRefusal) || (error.code !== undefined && ACCESS_CODES.includes(error.code) && !isFewViewers(error));
}

export function metaStoriesProvider(fetchImpl: typeof fetch = fetch): StoriesProvider {
  const call = metaCall(fetchImpl);

  async function readItems(token: string, mediaId: string, params: Record<string, string>): Promise<MetricItem[]> {
    const body = (await call('GET', `${encodeURIComponent(mediaId)}/insights`, token, params)) as { data?: MetricItem[] };
    return Array.isArray(body?.data) ? body.data : [];
  }

  /** Guarda nos `valores` as métricas simples que vieram. Devolve as que vieram (número finito). */
  function takeSimple(items: MetricItem[], valores: StoryValues, wanted: readonly SimpleMetric[]): Set<SimpleMetric> {
    const got = new Set<SimpleMetric>();
    for (const item of items) {
      const metric = wanted.find((m) => m === item?.name);
      if (!metric) continue;
      const value = finiteInt(item.values?.[0]?.value) ?? finiteInt(item.total_value?.value);
      if (value === null) continue;
      (valores as unknown as Record<string, number | null>)[SIMPLE_KEY[metric]] = value;
      got.add(metric);
    }
    return got;
  }

  /** Guarda a navegação. Um tipo de toque que a Meta não listou fica nulo (nunca zero). Devolve se veio algum. */
  function takeNavigation(items: MetricItem[], valores: StoryValues): boolean {
    const nav = items.find((i) => i?.name === 'navigation');
    const results = nav?.total_value?.breakdowns?.[0]?.results;
    let any = false;
    for (const result of Array.isArray(results) ? results : []) {
      const dims = Array.isArray(result?.dimension_values) ? (result.dimension_values as unknown[]) : [];
      const action = typeof dims[0] === 'string' ? dims[0].toLowerCase() : '';
      const key = NAVIGATION_KEY[action];
      const value = finiteInt(result?.value);
      if (!key || value === null) continue;
      (valores as unknown as Record<string, number | null>)[key] = value;
      any = true;
    }
    return any;
  }

  const navigationParams = { metric: 'navigation', breakdown: 'story_navigation_action_type' };

  return {
    async listarStories(token, igUserId) {
      const body = (await call('GET', `${encodeURIComponent(igUserId)}/stories`, token, { fields: LIST_FIELDS })) as {
        data?: Array<Record<string, unknown>>;
      };
      if (!Array.isArray(body?.data)) throw new ApiError('A Meta não devolveu a lista de stories. Tente de novo em instantes.', 502);
      const found: ListedStoryMedia[] = [];
      for (const item of body.data) {
        const mediaId = item?.id;
        const publicadoEm = typeof item?.timestamp === 'string' ? new Date(item.timestamp) : null;
        // Sem ID ou sem data não há como coletar nem calcular as 24 h: o item é ignorado
        if (typeof mediaId !== 'string' || !mediaId || !publicadoEm || Number.isNaN(publicadoEm.getTime())) continue;
        const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
        found.push({
          mediaId,
          tipo: item.media_type === 'VIDEO' ? 'video' : 'imagem',
          permalink: text(item.permalink),
          miniatura: text(item.thumbnail_url) ?? text(item.media_url),
          legenda: text(item.caption),
          publicadoEm
        });
      }
      return found;
    },

    async lerInsightsStory(token, mediaId) {
      const valores = emptyStoryValues();
      const faltaram: string[] = [];
      let poucos = 0;

      // 1) Todas as métricas simples numa chamada. Poucos espectadores já responde pelo story inteiro.
      let simple = new Set<SimpleMetric>();
      let simpleError: unknown = null;
      try {
        simple = takeSimple(await readItems(token, mediaId, { metric: SIMPLE_METRICS.join(',') }), valores, SIMPLE_METRICS);
      } catch (error) {
        if (isFewViewers(error)) return { tipo: 'poucos-espectadores' };
        if (isAccessRefusal(error)) throw error;
        simpleError = error;
        // Alguma métrica foi recusada (nome não aceito, "em desenvolvimento"): tenta uma a uma
        for (const metric of SIMPLE_METRICS) {
          try {
            if (takeSimple(await readItems(token, mediaId, { metric }), valores, [metric]).size) simple.add(metric);
          } catch (inner) {
            if (isFewViewers(inner)) poucos++;
            else if (isAccessRefusal(inner)) throw inner;
          }
        }
      }
      for (const metric of SIMPLE_METRICS) if (!simple.has(metric)) faltaram.push(STORY_VALUE_LABEL[SIMPLE_KEY[metric]]);

      // 2) Navegação, separada: pede o detalhamento por tipo de toque, que as outras métricas não aceitam
      let navigation = false;
      try {
        navigation = takeNavigation(await readItems(token, mediaId, navigationParams), valores);
      } catch (error) {
        if (isFewViewers(error)) poucos++;
        else if (isAccessRefusal(error)) throw error;
      }
      if (!navigation) faltaram.push('navegação (avançar, voltar, sair)');
      else for (const key of NAVIGATION_KEYS) if (valores[key] === null) faltaram.push(STORY_VALUE_LABEL[key]);

      const gotAny = simple.size > 0 || navigation;
      if (!gotAny) {
        if (poucos > 0) return { tipo: 'poucos-espectadores' };
        // Nada veio e a Meta recusou: o erro da primeira chamada explica o motivo
        if (simpleError) throw simpleError;
        return { tipo: 'numeros', valores, aviso: 'A Meta não devolveu números para este story.' };
      }
      const motivo = poucos > 0 ? ' Alguns números a Meta recusou por poucos espectadores.' : '';
      return faltaram.length
        ? { tipo: 'numeros', valores, aviso: `Parte dos números não veio da Meta: ${faltaram.join(', ')}.${motivo}` }
        : { tipo: 'numeros', valores };
    }
  };
}
