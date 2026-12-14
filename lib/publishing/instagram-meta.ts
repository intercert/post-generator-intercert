// Provedor de publicação do Instagram pela Meta (API com login do Facebook, graph.facebook.com).
// O fetch é injetável para os testes. O token vai só no parâmetro access_token e nunca entra em mensagem de erro.
import { ApiError } from '@/lib/api-error';
import type { PublishingProvider } from '@/lib/publishing/types';

const GRAPH = 'https://graph.facebook.com';
const REJECT_MESSAGE: Record<number, string> = {
  190: 'O token foi recusado pela Meta: está inválido, vencido ou sem permissão.',
  100: 'A Meta não encontrou essa conta com esse token. Confira o ID da conta e se o token foi gerado para ela.',
  10: 'A Meta recusou o acesso: falta permissão para esta conta.',
  200: 'A Meta recusou o acesso: falta permissão para esta conta.'
};

interface MetaErrorBody {
  error?: { message?: unknown; code?: unknown };
}

/** Texto da Meta sem o token (a Meta não costuma devolvê-lo, mas o painel nunca repete o que não controla). */
function reasonFrom(body: MetaErrorBody, token: string): string {
  const code = typeof body.error?.code === 'number' ? body.error.code : undefined;
  const message = typeof body.error?.message === 'string' ? body.error.message.split(token).join('[token]') : '';
  const known = code !== undefined ? REJECT_MESSAGE[code] : undefined;
  const detail = message ? ` Resposta da Meta: ${message}` : '';
  return `${known ?? 'A Meta recusou o pedido.'}${detail}${code !== undefined ? ` (código ${code})` : ''}`;
}

export function metaProvider(fetchImpl: typeof fetch = fetch): PublishingProvider {
  return {
    async verificarConta(token, igUserId) {
      const url = new URL(`${GRAPH}/${encodeURIComponent(igUserId)}`);
      url.searchParams.set('fields', 'id,username');
      url.searchParams.set('access_token', token);

      let res: Response;
      try {
        res = await fetchImpl(url, { method: 'GET' });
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

      const data = body as { id?: unknown; username?: unknown };
      if (typeof data.id !== 'string' || typeof data.username !== 'string') {
        throw new ApiError('A Meta não devolveu o perfil dessa conta. Confira o ID e o token.', 400);
      }
      if (data.id !== igUserId) {
        throw new ApiError('A Meta devolveu outra conta no lugar da pedida. Nada foi guardado; confira o ID da conta.', 400);
      }
      return { igUserId: data.id, username: data.username };
    }
  };
}
