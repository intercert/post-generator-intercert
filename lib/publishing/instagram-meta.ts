// Provedor de publicação do Instagram pela Meta (API com login do Facebook, graph.facebook.com).
// O fetch é injetável para os testes. O token vai só no parâmetro access_token e nunca entra em mensagem de erro.
import { ApiError } from '@/lib/api-error';
import { ACCESS_CODES, MetaRefusal, metaCall } from '@/lib/publishing/meta-call';
import { INSIGHT_LABEL, INSIGHT_METRICS, type InsightMetric } from '@/lib/publishing/constants';
import type { ContainerStatus, InsightValues, PublishingProvider } from '@/lib/publishing/types';

const STATUSES: readonly ContainerStatus[] = ['FINISHED', 'IN_PROGRESS', 'ERROR', 'EXPIRED', 'PUBLISHED'];

export { MetaRefusal } from '@/lib/publishing/meta-call';

export function metaProvider(fetchImpl: typeof fetch = fetch): PublishingProvider {
  const call = metaCall(fetchImpl);

  const idOf = (body: unknown, what: string): string => {
    const id = (body as { id?: unknown } | null)?.id;
    if (typeof id !== 'string' || !id) throw new ApiError(`A Meta não devolveu ${what}.`, 502);
    return id;
  };

  /** Lê as métricas pedidas de uma mídia; o que a Meta não devolve fica de fora do mapa. */
  async function readMetrics(token: string, mediaId: string, metrics: readonly InsightMetric[]): Promise<Map<InsightMetric, number | null>> {
    const body = (await call('GET', `${encodeURIComponent(mediaId)}/insights`, token, { metric: metrics.join(',') })) as {
      data?: Array<{ name?: unknown; values?: Array<{ value?: unknown }> }>;
    };
    const found = new Map<InsightMetric, number | null>();
    for (const item of Array.isArray(body.data) ? body.data : []) {
      const metric = metrics.find((m) => m === item?.name);
      if (!metric) continue;
      const value = item.values?.[0]?.value;
      found.set(metric, typeof value === 'number' && Number.isFinite(value) ? value : null);
    }
    return found;
  }

  return {
    async verificarConta(token, igUserId) {
      const data = (await call('GET', encodeURIComponent(igUserId), token, { fields: 'id,username' })) as {
        id?: unknown;
        username?: unknown;
      };
      if (typeof data.id !== 'string' || typeof data.username !== 'string') {
        throw new ApiError('A Meta não devolveu o perfil dessa conta. Confira o ID e o token.', 400);
      }
      if (data.id !== igUserId) {
        throw new ApiError('A Meta devolveu outra conta no lugar da pedida. Nada foi guardado; confira o ID da conta.', 400);
      }
      return { igUserId: data.id, username: data.username };
    },

    async lerLimite(token, igUserId) {
      const body = (await call('GET', `${encodeURIComponent(igUserId)}/content_publishing_limit`, token, {
        fields: 'quota_usage,config'
      })) as { data?: Array<{ quota_usage?: unknown; config?: { quota_total?: unknown } }> };
      const item = body.data?.[0];
      const usado = item?.quota_usage;
      const total = item?.config?.quota_total;
      if (typeof usado !== 'number' || typeof total !== 'number') {
        throw new ApiError('A Meta não informou o limite de publicações. Tente de novo em instantes.', 502);
      }
      return { usado, total };
    },

    async criarConteiner(token, igUserId, post) {
      const params: Record<string, string> = post.story ? { image_url: post.imageUrl, media_type: 'STORIES' } : { image_url: post.imageUrl, caption: post.legenda };
      let body: unknown;
      try {
        body = await call('POST', `${encodeURIComponent(igUserId)}/media`, token, params);
      } catch (error) {
        // Só conta Comercial publica story por API; a Meta recusa as de criador com o código 10
        if (post.story && error instanceof MetaRefusal && error.code === 10) {
          throw new MetaRefusal(`${error.message} Story só é publicado por API em conta Comercial (Business) do Instagram.`, error.code, error.detail);
        }
        throw error;
      }
      return { creationId: idOf(body, 'o identificador do contêiner') };
    },

    async statusConteiner(token, creationId) {
      const body = (await call('GET', encodeURIComponent(creationId), token, { fields: 'status_code,status' })) as {
        status_code?: unknown;
        status?: unknown;
      };
      const code = body.status_code;
      if (typeof code !== 'string' || !(STATUSES as readonly string[]).includes(code)) {
        throw new ApiError('A Meta devolveu uma situação desconhecida para a imagem.', 502);
      }
      return { status: code as ContainerStatus, detalhe: typeof body.status === 'string' ? body.status : undefined };
    },

    async publicarConteiner(token, igUserId, creationId) {
      const body = await call('POST', `${encodeURIComponent(igUserId)}/media_publish`, token, { creation_id: creationId });
      return { mediaId: idOf(body, 'o identificador do post publicado') };
    },

    async lerInsights(token, mediaId) {
      const valores = Object.fromEntries(INSIGHT_METRICS.map((m) => [m, null])) as InsightValues;
      try {
        for (const [metric, value] of await readMetrics(token, mediaId, INSIGHT_METRICS)) valores[metric] = value;
        return { valores };
      } catch (error) {
        // Só uma recusa sobre as métricas pede nova tentativa uma a uma. Token ruim, rede e resposta ilegível sobem.
        if (!(error instanceof MetaRefusal) || (error.code !== undefined && ACCESS_CODES.includes(error.code))) throw error;
        const faltaram: InsightMetric[] = [];
        for (const metric of INSIGHT_METRICS) {
          try {
            const one = await readMetrics(token, mediaId, [metric]);
            if (one.has(metric)) valores[metric] = one.get(metric) ?? null;
            else faltaram.push(metric);
          } catch (inner) {
            if (!(inner instanceof MetaRefusal) || (inner.code !== undefined && ACCESS_CODES.includes(inner.code))) throw inner;
            faltaram.push(metric);
          }
        }
        if (faltaram.length === INSIGHT_METRICS.length) throw error;
        return { valores, aviso: `Parte dos números não veio da Meta: ${faltaram.map((m) => INSIGHT_LABEL[m]).join(', ')}.` };
      }
    }
  };
}
