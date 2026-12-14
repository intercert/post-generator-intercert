// Endereço público e assinado da imagem de uma publicação (AD-2). A Meta busca o JPEG por uma URL pública, e esta é a
// única rota do app sem login: a assinatura é o único controle. Formato: <validade em segundos>-<HMAC em hexadecimal>.
// A chave é derivada de TOKEN_ENCRYPTION_KEY (outro propósito, outra chave), então não há variável nova.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

/** Quanto tempo o endereço vale (a Meta busca a imagem logo ao criar o contêiner). */
export const MEDIA_TOKEN_TTL_SECONDS = 60 * 60;

function signingKey(env?: Env): Buffer {
  return createHmac('sha256', readEncryptionKey(env)).update('media-url-v1').digest();
}

function signature(publicationId: string, expires: number, env?: Env): string {
  return createHmac('sha256', signingKey(env)).update(`media:${publicationId}:${expires}`).digest('hex');
}

export function signMediaToken(publicationId: string, now: Date = new Date(), env?: Env): string {
  const expires = Math.floor(now.getTime() / 1000) + MEDIA_TOKEN_TTL_SECONDS;
  return `${expires}-${signature(publicationId, expires, env)}`;
}

/** true só quando a assinatura confere para esta publicação e ainda não venceu. Nunca lança por entrada ruim. */
export function verifyMediaToken(publicationId: string, token: string, now: Date = new Date(), env?: Env): boolean {
  const match = /^(\d{1,12})-([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expires = Number(match[1]);
  if (expires < Math.floor(now.getTime() / 1000)) return false;
  const expected = Buffer.from(signature(publicationId, expires, env), 'hex');
  const given = Buffer.from(match[2], 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Caminho público da imagem. Não termina em extensão de imagem: o matcher do proxy deixaria passar sem exceção. */
export function mediaPath(publicationId: string, token: string): string {
  return `/api/public/media/${publicationId}/${token}`;
}
