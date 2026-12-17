// Cola das rotas PÚBLICAS da aprovação do cliente (sem login): cabeçalhos de segurança, o limite de tentativas e o mapa de
// erros. Sem detalhe do servidor nas respostas: aqui NÃO se usa `handle()` de `lib/db.ts`, porque ele descreve falha de
// conexão com o banco (endereço, usuário), e isso não pode chegar a quem não tem login.
import { ApiError } from '@/lib/api-error';
import { LinkAnsweredError, RETRY_AFTER_SECONDS, clientIp, createApprovalGuard, type ApprovalGuard } from '@/lib/agents/client-approval';

/** Nada da aprovação fica em cache, nem em CDN nem no navegador; a página não deve ser indexada nem vazar o endereço. */
export const PUBLIC_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'
} as const;

/** Um limitador por instância do servidor (em memória; veja `rate-limit.ts`). Fica no global para sobreviver ao recarregar do dev. */
const globalForGuard = globalThis as unknown as { __clientApprovalGuard?: ApprovalGuard };
export const approvalGuard = (): ApprovalGuard => (globalForGuard.__clientApprovalGuard ??= createApprovalGuard());

export const jsonPublic = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { ...PUBLIC_HEADERS, ...extra } });

/** O erro como a resposta pública: só a mensagem e, no 410, que já foi respondido. Qualquer outro erro vira 500 genérico. */
export function publicError(error: unknown): Response {
  if (error instanceof LinkAnsweredError) return jsonPublic({ error: error.message, respondido: true, decisao: error.decisao }, 410);
  if (error instanceof ApiError) {
    return jsonPublic({ error: error.message }, error.status, error.status === 429 ? { 'Retry-After': String(RETRY_AFTER_SECONDS) } : {});
  }
  console.error('Erro na aprovação do cliente:', error);
  return jsonPublic({ error: 'Não foi possível abrir agora. Tente de novo em instantes.' }, 500);
}

/**
 * Roda `run` com o limite de tentativas. Conta uma falha do IP quando o link não vale (404), para travar quem tenta
 * adivinhar códigos. O código vem da URL e nunca é registrado em log.
 */
export async function guarded<T>(headers: Pick<Headers, 'get'>, codigo: string, kind: 'ver' | 'resposta', run: () => Promise<T>): Promise<T> {
  const ip = clientIp(headers);
  const guard = approvalGuard();
  guard.check(ip, codigo, kind);
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) guard.failed(ip);
    throw error;
  }
}
