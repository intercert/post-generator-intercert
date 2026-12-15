// Provedor de publicação do Instagram pela Meta (API com login do Facebook, graph.facebook.com).
// O fetch é injetável para os testes. O token vai só no parâmetro access_token e nunca entra em mensagem de erro.
import { ApiError } from '@/lib/api-error';
import { INSIGHT_LABEL, INSIGHT_METRICS, type InsightMetric } from '@/lib/publishing/constants';
import type { ContainerStatus, InsightValues, PublishingProvider } from '@/lib/publishing/types';

const GRAPH = 'https://graph.facebook.com';
const REJECT_MESSAGE: Record<number, string> = {
  190: 'O token foi recusado pela Meta: está inválido, vencido ou sem permissão.',
  100: 'A Meta não encontrou essa conta com esse token. Confira o ID da conta e se o token foi gerado para ela.',
  10: 'A Meta recusou o acesso: falta permissão para esta conta.',
  200: 'A Meta recusou o acesso: falta permissão para esta conta.',
  9007: 'A Meta ainda está processando a imagem. Tente de novo em instantes.',
  9004: 'A Meta não conseguiu baixar a imagem do endereço enviado. Confira se PUBLIC_BASE_URL aponta para um endereço público.'
};
/** Recusas que não passam por tentar métrica por métrica: token inválido ou sem permissão (190, 10, 200, 102). */
const ACCESS_CODES: readonly number[] = [190, 10, 200, 102];
const STATUSES: readonly ContainerStatus[] = ['FINISHED', 'IN_PROGRESS', 'ERROR', 'EXPIRED', 'PUBLISHED'];

interface MetaErrorBody {
  error?: { message?: unknown; code?: unknown; error_subcode?: unknown };
}

/** Recusa da Meta (400), com o código dela para quem precisar decidir o que fazer. */
export class MetaRefusal extends ApiError {
  constructor(
    message: string,
    public code: number | undefined,
    /** Texto original da Meta, sem o token; vazio se ela não mandou. */
    public detail: string = ''
  ) {
    super(message, 400);
  }
}

/** Texto da Meta sem o token (a Meta não costuma devolvê-lo, mas o painel nunca repete o que não controla). */
function reasonFrom(body: MetaErrorBody, token: string): string {
  const code = typeof body.error?.code === 'number' ? body.error.code : undefined;
  const sub = typeof body.error?.error_subcode === 'number' ? body.error.error_subcode : undefined;
  const message = typeof body.error?.message === 'string' ? body.error.message.split(token).join('[token]') : '';
  const known = (sub !== undefined ? REJECT_MESSAGE[sub] : undefined) ?? (code !== undefined ? REJECT_MESSAGE[code] : undefined);
  const detail = message ? ` Resposta da Meta: ${message}` : '';
  return `${known ?? 'A Meta recusou o pedido.'}${detail}${code !== undefined ? ` (código ${code})` : ''}`;
}

export function metaProvider(fetchImpl: typeof fetch = fetch): PublishingProvider {
  /**
   * Uma chamada à Graph API. Falha de rede e resposta ilegível viram 502 (o resultado pode ser desconhecido);
   * uma recusa da Meta vira 400 com o motivo.
   */
  async function call(method: 'GET' | 'POST', path: string, token: string, params: Record<string, string>): Promise<unknown> {
    const url = new URL(`${GRAPH}/${path}`);
    const init: RequestInit = { method };
    if (method === 'GET') {
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
      url.searchParams.set('access_token', token);
    } else {
      init.body = new URLSearchParams({ ...params, access_token: token });
    }

    let res: Response;
    try {
      res = await fetchImpl(url, init);
    } catch {
      throw new ApiError('Não foi possível falar com a Meta agora. Tente de novo em instantes.', 502);
    }

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiError('A Meta respondeu algo que o painel não entendeu. Tente de novo em instantes.', 502);
    }

    if (!res.ok) {
      const meta = (body ?? {}) as MetaErrorBody;
      const detail = typeof meta.error?.message === 'string' ? meta.error.message.split(token).join('[token]') : '';
      throw new MetaRefusal(reasonFrom(meta, token), typeof meta.error?.code === 'number' ? meta.error.code : undefined, detail);
    }
    return body;
  }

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
      const body = await call('POST', `${encodeURIComponent(igUserId)}/media`, token, {
        image_url: post.imageUrl,
        caption: post.legenda
      });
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
