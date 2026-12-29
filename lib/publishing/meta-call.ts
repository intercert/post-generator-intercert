// Chamada à Graph API da Meta, compartilhada por tudo que fala com ela (publicar, posts, conta, stories).
// O fetch é injetável para os testes. O token vai só no parâmetro access_token e nunca entra em mensagem de erro.
import { ApiError } from '@/lib/api-error';

const GRAPH = 'https://graph.facebook.com';
const REJECT_MESSAGE: Record<number, string> = {
  190: 'O token foi recusado pela Meta: está inválido, vencido ou sem permissão.',
  100: 'A Meta não encontrou essa conta com esse token. Confira o ID da conta e se o token foi gerado para ela.',
  10: 'A Meta recusou o acesso: falta permissão para esta conta.',
  200: 'A Meta recusou o acesso: falta permissão para esta conta.',
  2534022: 'Passou o prazo de 24 horas para responder essa mensagem do Direct.',
  9007: 'A Meta ainda está processando a imagem. Tente de novo em instantes.',
  9004: 'A Meta não conseguiu baixar a imagem do endereço enviado. Avise quem cuida do sistema: o endereço público do painel pode estar errado.'
};
/** Recusas que não passam por tentar métrica por métrica: token inválido ou sem permissão (190, 10, 200, 102). */
export const ACCESS_CODES: readonly number[] = [190, 10, 200, 102];
/** Falta de permissão no token (10 e 200): o token vale, mas não tem o escopo do pedido. Não marca a conta como recusada. */
export const PERMISSION_CODES: readonly number[] = [10, 200];
export function isPermissionGap(error: unknown): boolean {
  return error instanceof MetaRefusal && error.code !== undefined && PERMISSION_CODES.includes(error.code);
}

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

/** Uma chamada à Graph API; o `fetch` entra por parâmetro para os testes. */
export function metaCall(fetchImpl: typeof fetch = fetch) {
  return async function call(method: 'GET' | 'POST' | 'DELETE', path: string, token: string, params: Record<string, string>): Promise<unknown> {
    const url = new URL(`${GRAPH}/${path}`);
    const init: RequestInit = { method };
    if (method !== 'POST') {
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
}

export type MetaCall = ReturnType<typeof metaCall>;
