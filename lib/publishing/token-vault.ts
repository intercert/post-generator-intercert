// Cofre do token do Instagram: cifra e decifra com AES-256-GCM. Só roda no servidor (usa node:crypto).
// A chave vem de TOKEN_ENCRYPTION_KEY (32 bytes em base64). Formato guardado: v1.<iv>.<tag>.<texto>, em base64url.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ApiError } from '@/lib/api-error';

const VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;

const KEY_HELP =
  'Defina TOKEN_ENCRYPTION_KEY no ambiente do servidor com 32 bytes em base64 (gere com: openssl rand -base64 32) e reinicie o app.';

/** O que o dono lê; o nome da variável e o comando vão só para o log. */
const KEY_MESSAGE = 'A proteção do token do Instagram ainda não está configurada no servidor. Avise quem cuida do sistema.';

/** Lê a chave do ambiente. Sem chave, ou com tamanho errado, o painel recusa guardar o token (503). */
export type Env = Record<string, string | undefined>;

export function readEncryptionKey(env: Env = process.env): Buffer {
  const raw = env.TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw) {
    console.error(`A chave para cifrar o token não está configurada. ${KEY_HELP}`);
    throw new ApiError(KEY_MESSAGE, 503);
  }
  const key = Buffer.from(raw, 'base64');
  if (key.length !== KEY_BYTES) {
    console.error(`A chave TOKEN_ENCRYPTION_KEY não tem 32 bytes. ${KEY_HELP}`);
    throw new ApiError(KEY_MESSAGE, 503);
  }
  return key;
}

export function encryptToken(token: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const text = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv, tag, text].map((part) => (typeof part === 'string' ? part : part.toString('base64url'))).join('.');
}

/** Decifra um token guardado. Chave errada ou texto alterado lançam erro (a mensagem não traz o token). */
export function decryptToken(stored: string, key: Buffer): string {
  const [version, iv, tag, text] = stored.split('.');
  if (version !== VERSION || !iv || !tag || !text) throw new Error('Token guardado em formato desconhecido.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(text, 'base64url')), decipher.final()]).toString('utf8');
}
