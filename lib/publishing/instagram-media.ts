// Lista as mídias da conta do Instagram e lê os números de cada uma pela Meta (graph.facebook.com). Fica separado de
// instagram-meta.ts, que cuida de publicar. O fetch é injetável para os testes. O token vai só no parâmetro
// access_token (metaCall) e nunca entra em mensagem de erro. A lista pagina pelo cursor `after`, nunca pela
// URL de `paging.next`, porque essa URL traz o token.
import { ACCESS_CODES, MetaRefusal, metaCall } from '@/lib/publishing/meta-call';
import {
  EMPTY_MEDIA_VALUES,
  METRICS_BY_TIPO,
  METRIC_FIELD,
  METRIC_LABEL,
  type ListedMedia,
  type MediaInsightsResult,
  type MediaListing,
  type MediaMetricName,
  type MediaProvider,
  type MediaTipo,
  type MediaValues
} from '@/lib/publishing/media-types';

const FIELDS = 'id,media_type,media_product_type,permalink,thumbnail_url,media_url,caption,timestamp,like_count,comments_count';
/** Mídias por página e páginas por rodada: no máximo 200 mídias, as mais recentes (a Meta lista da mais nova à mais antiga). */
export const LIST_PAGE_SIZE = 50;
export const LIST_MAX_PAGES = 4;

interface RawMedia {
  id?: unknown;
  media_type?: unknown;
  media_product_type?: unknown;
  permalink?: unknown;
  thumbnail_url?: unknown;
  media_url?: unknown;
  caption?: unknown;
  timestamp?: unknown;
  like_count?: unknown;
  comments_count?: unknown;
}

const count = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

/** Tipo para o painel: reel pelo produto, carrossel pelo tipo, o resto é feed. Story não entra (tem coleta própria). */
export function tipoOf(mediaType: string, productType: string | null): MediaTipo | null {
  if (productType === 'STORY') return null;
  if (productType === 'REELS') return 'REELS';
  if (mediaType === 'CAROUSEL_ALBUM') return 'CAROUSEL';
  return 'FEED';
}

/** Uma mídia da lista da Meta, ou null se faltar o que o painel precisa (ID, data) ou se for story. */
export function normalizeMedia(raw: RawMedia): ListedMedia | null {
  const mediaId = text(raw?.id);
  const mediaType = text(raw?.media_type) ?? 'IMAGE';
  const publishedAt = typeof raw?.timestamp === 'string' ? new Date(raw.timestamp) : null;
  if (!mediaId || !publishedAt || Number.isNaN(publishedAt.getTime())) return null;
  const tipo = tipoOf(mediaType, text(raw.media_product_type));
  if (!tipo) return null;
  // Vídeo só tem miniatura em thumbnail_url; o media_url dele é o arquivo do vídeo e não serve de imagem
  const thumbnailUrl = text(raw.thumbnail_url) ?? (mediaType === 'VIDEO' ? null : text(raw.media_url));
  return { mediaId, mediaType, tipo, permalink: text(raw.permalink), thumbnailUrl, legenda: text(raw.caption), publishedAt, likeCount: count(raw.like_count), commentCount: count(raw.comments_count) };
}

export function mediaProvider(fetchImpl: typeof fetch = fetch): MediaProvider {
  const call = metaCall(fetchImpl);

  /** Lê as métricas pedidas de uma mídia; o que a Meta não devolve fica de fora do mapa. */
  async function readMetrics(token: string, mediaId: string, metrics: readonly MediaMetricName[]): Promise<Map<MediaMetricName, number | null>> {
    const body = (await call('GET', `${encodeURIComponent(mediaId)}/insights`, token, { metric: metrics.join(',') })) as {
      data?: Array<{ name?: unknown; values?: Array<{ value?: unknown }> }>;
    };
    const found = new Map<MediaMetricName, number | null>();
    for (const item of Array.isArray(body?.data) ? body.data : []) {
      const metric = metrics.find((m) => m === item?.name);
      if (!metric) continue;
      const value = item.values?.[0]?.value;
      found.set(metric, typeof value === 'number' && Number.isFinite(value) ? value : null);
    }
    return found;
  }

  const isMetricRefusal = (error: unknown): error is MetaRefusal =>
    error instanceof MetaRefusal && (error.code === undefined || !ACCESS_CODES.includes(error.code));

  return {
    async listarMidias(token, igUserId): Promise<MediaListing> {
      const midias = new Map<string, ListedMedia>();
      let after: string | undefined;
      let aviso: string | undefined;
      for (let page = 0; page < LIST_MAX_PAGES; page++) {
        let body: { data?: RawMedia[]; paging?: { next?: unknown; cursors?: { after?: unknown } } };
        try {
          body = (await call('GET', `${encodeURIComponent(igUserId)}/media`, token, {
            fields: FIELDS,
            limit: String(LIST_PAGE_SIZE),
            ...(after ? { after } : {})
          })) as typeof body;
        } catch (error) {
          // A primeira página falhar é erro; depois dela, fica o que já veio (token recusado e rede sobem sempre)
          if (page === 0 || !isMetricRefusal(error)) throw error;
          aviso = 'A lista de posts da Meta veio incompleta; as mídias mais antigas ficam para a próxima rodada.';
          break;
        }
        for (const raw of Array.isArray(body?.data) ? body.data : []) {
          const media = normalizeMedia(raw);
          if (media) midias.set(media.mediaId, media);
        }
        const next = text(body?.paging?.cursors?.after);
        if (!body?.paging?.next || !next || next === after) break;
        after = next;
      }
      return { midias: [...midias.values()], aviso };
    },

    async lerInsightsMidia(token, mediaId, tipo): Promise<MediaInsightsResult> {
      const metrics = METRICS_BY_TIPO[tipo];
      const valores: MediaValues = { ...EMPTY_MEDIA_VALUES };
      const read = (found: Map<MediaMetricName, number | null>) => {
        for (const [metric, value] of found) valores[METRIC_FIELD[metric]] = value;
      };
      const missing = () => metrics.filter((m) => valores[METRIC_FIELD[m]] === null);
      const warn = (faltaram: readonly MediaMetricName[]) =>
        faltaram.length > 0 && faltaram.length < metrics.length
          ? `Parte dos números não veio da Meta: ${faltaram.map((m) => METRIC_LABEL[m]).join(', ')}.`
          : undefined;

      try {
        read(await readMetrics(token, mediaId, metrics));
        return { valores, aviso: warn(missing()) };
      } catch (error) {
        // Só uma recusa sobre as métricas pede nova tentativa uma a uma (algumas estão "em desenvolvimento" ou não
        // existem para o tipo). Token ruim, rede e resposta ilegível sobem.
        if (!isMetricRefusal(error)) throw error;
        for (const metric of metrics) {
          try {
            read(await readMetrics(token, mediaId, [metric]));
          } catch (inner) {
            if (!isMetricRefusal(inner)) throw inner;
          }
        }
        const faltaram = missing();
        if (faltaram.length === metrics.length) throw error;
        return { valores, aviso: warn(faltaram) };
      }
    }
  };
}
