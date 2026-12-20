import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { decryptToken, encryptToken, readEncryptionKey } from '@/lib/publishing/token-vault';

const KEY = Buffer.alloc(32, 7);
const TOKEN = 'EAAa-token-de-teste-' + 'x'.repeat(40);

describe('cofre do token', () => {
  it('cifra e decifra de volta o mesmo token', () => {
    expect(decryptToken(encryptToken(TOKEN, KEY), KEY)).toBe(TOKEN);
  });

  it('não deixa o token legível no valor guardado', () => {
    const stored = encryptToken(TOKEN, KEY);
    expect(stored).not.toContain(TOKEN);
    expect(stored.startsWith('v1.')).toBe(true);
  });

  it('gera um valor diferente a cada vez (vetor aleatório)', () => {
    expect(encryptToken(TOKEN, KEY)).not.toBe(encryptToken(TOKEN, KEY));
  });

  it('recusa decifrar com outra chave', () => {
    expect(() => decryptToken(encryptToken(TOKEN, KEY), Buffer.alloc(32, 9))).toThrow();
  });

  it('recusa um valor adulterado', () => {
    const [v, iv, tag, text] = encryptToken(TOKEN, KEY).split('.');
    const swapped = text.startsWith('A') ? 'B' + text.slice(1) : 'A' + text.slice(1);
    expect(() => decryptToken([v, iv, tag, swapped].join('.'), KEY)).toThrow();
  });

  it('recusa um formato desconhecido sem repetir o conteúdo', () => {
    expect(() => decryptToken('v9.a.b.c', KEY)).toThrow(/formato desconhecido/);
  });
});

describe('chave de cifra do ambiente', () => {
  it('lê 32 bytes em base64', () => {
    expect(readEncryptionKey({ TOKEN_ENCRYPTION_KEY: KEY.toString('base64') }).equals(KEY)).toBe(true);
  });

  it('sem chave: 503 explicando o que falta', () => {
    try {
      readEncryptionKey({});
      throw new Error('deveria ter falhado');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(503);
      expect((error as ApiError).message).toContain('proteção do token');
    }
  });

  it('chave com tamanho errado: 503', () => {
    expect(() => readEncryptionKey({ TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') })).toThrow(/proteção do token/);
  });
});
