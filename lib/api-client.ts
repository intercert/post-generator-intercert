// Chamadas às rotas /api do próprio app, com mensagens de erro em português.

/** A mensagem de um corpo { error: "..." } das rotas; null quando o corpo não tem esse formato. */
function errorMessageOf(data: unknown): string | null {
  return typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string' ? data.error : null;
}

/** Erro de uma resposta com keep-alive; leva o corpo inteiro para quem precisa de mais que a mensagem. */
export class KeepAliveError extends Error {
  constructor(
    message: string,
    readonly body: unknown
  ) {
    super(message);
  }
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  }
  if (!res.ok) {
    let message = 'O servidor não conseguiu concluir o pedido.';
    try {
      message = errorMessageOf(await res.json()) ?? message;
    } catch {
      // resposta sem JSON
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const jsonRequest = (method: 'PUT' | 'POST' | 'PATCH' | 'DELETE', body?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body)
});

/** Mensagem para uma resposta de erro das rotas: a do corpo, a do proxy (502 a 504) ou o `fallback`. */
export async function errorFrom(res: Response, fallback: string): Promise<string> {
  try {
    const message = errorMessageOf(await res.json());
    if (message !== null) return message;
  } catch {
    // resposta sem JSON
  }
  // Página de erro do proxy do servidor (não vem do app)
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return 'O servidor demorou demais para responder e a conexão foi cortada. Tente de novo; se continuar, avise quem cuida do servidor.';
  }
  return fallback;
}

/** Lê o JSON de uma resposta com keep-alive: os erros chegam no corpo ({ error }) com status 200. */
export async function readKeepAliveJson<T>(res: Response, fallback: string): Promise<T> {
  const data: unknown = await res.json();
  const message = errorMessageOf(data);
  if (message !== null) throw new KeepAliveError(message, data);
  if (typeof data !== 'object' || data === null) throw new Error(fallback);
  return data as T;
}
