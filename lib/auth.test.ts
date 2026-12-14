import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_MAX_AGE, checkCredentials, createSessionToken, verifySessionToken } from '@/lib/auth';

const EMAIL = 'voce@empresa.com.br';
const SENHA = 'senha-de-teste';

beforeEach(() => {
  vi.stubEnv('LOGIN_EMAIL', EMAIL);
  vi.stubEnv('LOGIN_PASSWORD', SENHA);
  // Vazio conta como ausente: a chave de assinatura é derivada do e-mail e da senha
  vi.stubEnv('AUTH_SECRET', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('T-09 sessão por token', () => {
  it('um token recém-criado tem o formato "<expiração>.<assinatura>" e é válido', async () => {
    const token = await createSessionToken();
    expect(token).toMatch(/^\d+\.[0-9a-f]{64}$/);
    expect(await verifySessionToken(token)).toBe(true);
  });

  it('vale por 7 dias e deixa de valer depois', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
    const token = await createSessionToken();

    vi.setSystemTime(new Date('2026-12-14T12:00:00Z').getTime() + SESSION_MAX_AGE * 1000 - 1000);
    expect(await verifySessionToken(token)).toBe(true);

    vi.setSystemTime(new Date('2026-12-14T12:00:00Z').getTime() + SESSION_MAX_AGE * 1000 + 1000);
    expect(await verifySessionToken(token)).toBe(false);
  });

  it('rejeita assinatura adulterada, expiração trocada e texto sem o formato', async () => {
    const token = await createSessionToken();
    const [expira, assinatura] = token.split('.');
    const ultima = assinatura.endsWith('0') ? '1' : '0';

    expect(await verifySessionToken(`${expira}.${assinatura.slice(0, -1)}${ultima}`)).toBe(false);
    expect(await verifySessionToken(`${Number(expira) + 1000}.${assinatura}`)).toBe(false);
    expect(await verifySessionToken('lixo')).toBe(false);
    expect(await verifySessionToken(`${expira}.`)).toBe(false);
    expect(await verifySessionToken(undefined)).toBe(false);
  });

  it('um token deixa de valer quando a chave de assinatura muda', async () => {
    const token = await createSessionToken();
    vi.stubEnv('AUTH_SECRET', 'outra-chave-longa');
    expect(await verifySessionToken(token)).toBe(false);

    const comChave = await createSessionToken();
    expect(await verifySessionToken(comChave)).toBe(true);
  });

  it('sem LOGIN_EMAIL e LOGIN_PASSWORD, não cria token, não valida e não autentica', async () => {
    const token = await createSessionToken();
    vi.stubEnv('LOGIN_EMAIL', '');
    vi.stubEnv('LOGIN_PASSWORD', '');

    await expect(createSessionToken()).rejects.toThrow('LOGIN_EMAIL e LOGIN_PASSWORD não estão configurados no .env.');
    expect(await verifySessionToken(token)).toBe(false);
    expect(await checkCredentials(EMAIL, SENHA)).toBe(false);
  });

  it('checkCredentials ignora maiúsculas e espaços no e-mail, mas exige a senha exata', async () => {
    expect(await checkCredentials(EMAIL, SENHA)).toBe(true);
    expect(await checkCredentials('  VOCE@Empresa.com.br ', SENHA)).toBe(true);
    expect(await checkCredentials(EMAIL, 'SENHA-DE-TESTE')).toBe(false);
    expect(await checkCredentials(EMAIL, 'outra')).toBe(false);
    expect(await checkCredentials('outro@empresa.com.br', SENHA)).toBe(false);
  });

  it('checkCredentials rejeita valores que não são texto', async () => {
    expect(await checkCredentials(123, SENHA)).toBe(false);
    expect(await checkCredentials(EMAIL, undefined)).toBe(false);
    expect(await checkCredentials(null, null)).toBe(false);
  });
});
