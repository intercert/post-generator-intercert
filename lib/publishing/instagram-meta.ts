// Provedor de publicação do Instagram pela Meta (API com login do Facebook, graph.facebook.com).
// O fetch é injetável para os testes. O token vai só no parâmetro access_token e nunca entra em mensagem de erro.
import { ApiError } from '@/lib/api-error';
import type { ContainerStatus, PublishingProvider } from '@/lib/publishing/types';

const GRAPH = 'https://graph.facebook.com';
const REJECT_MESSAGE: Record<number, string> = {
  190: 'O token foi recusado pela Meta: está inválido, vencido ou sem permissão.',
  100: 'A Meta não encontrou essa conta com esse token. Confira o ID da conta e se o token foi gerado para ela.',
  10: 'A Meta recusou o acesso: falta permissão para esta conta.',
  200: 'A Meta recusou o acesso: falta permissão para esta conta.',
  9007: 'A Meta ainda está processando a imagem. Tente de novo em instantes.',
  9004: 'A Meta não conseguiu baixar a imagem do endereço enviado. Confira se PUBLIC_BASE_URL aponta para um endereço público.'
};
const STATUSES: readonly ContainerStatus[] = ['FINISHED', 'IN_PROGRESS', 'ERROR', 'EXPIRED', 'PUBLISHED'];

interface MetaErrorBody {
  error?: { message?: unknown; code?: unknown; error_subcode?: unknown };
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

    if (!res.ok) throw new ApiError(reasonFrom((body ?? {}) as MetaErrorBody, token), 400);
    return body;
  }

  const idOf = (body: unknown, what: string): string => {
    const id = (body as { id?: unknown } | null)?.id;
    if (typeof id !== 'string' || !id) throw new ApiError(`A Meta não devolveu ${what}.`, 502);
    return id;
  };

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
    }
  };
}
