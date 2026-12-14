import { describe, expect, it } from 'vitest';
import { MEDIA_TOKEN_TTL_SECONDS, mediaPath, signMediaToken, verifyMediaToken } from '@/lib/publishing/media-token';

const ENV = { TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 11).toString('base64') };
const OUTRA = { TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 12).toString('base64') };
const NOW = new Date('2026-12-14T12:00:00Z');

describe('endereço assinado da imagem (E02-REQ-04)', () => {
  it('uma assinatura recém-criada confere', () => {
    const token = signMediaToken('pub1', NOW, ENV);
    expect(verifyMediaToken('pub1', token, NOW, ENV)).toBe(true);
  });

  it('vence depois da validade', () => {
    const token = signMediaToken('pub1', NOW, ENV);
    const depois = new Date(NOW.getTime() + (MEDIA_TOKEN_TTL_SECONDS + 5) * 1000);
    expect(verifyMediaToken('pub1', token, depois, ENV)).toBe(false);
  });

  it('não vale para outra publicação', () => {
    const token = signMediaToken('pub1', NOW, ENV);
    expect(verifyMediaToken('pub2', token, NOW, ENV)).toBe(false);
  });

  it('não vale com outra chave', () => {
    const token = signMediaToken('pub1', NOW, ENV);
    expect(verifyMediaToken('pub1', token, NOW, OUTRA)).toBe(false);
  });

  it('recusa assinatura adulterada, validade esticada e lixo', () => {
    const token = signMediaToken('pub1', NOW, ENV);
    const [exp, sig] = token.split('-');
    expect(verifyMediaToken('pub1', `${exp}-${sig.replace(/.$/, sig.endsWith('0') ? '1' : '0')}`, NOW, ENV)).toBe(false);
    expect(verifyMediaToken('pub1', `${Number(exp) + 3600}-${sig}`, NOW, ENV)).toBe(false);
    for (const lixo of ['', 'abc', '1-2', `${exp}-${'z'.repeat(64)}`]) expect(verifyMediaToken('pub1', lixo, NOW, ENV)).toBe(false);
  });

  it('o caminho público não termina em extensão de imagem', () => {
    const path = mediaPath('pub1', signMediaToken('pub1', NOW, ENV));
    expect(path.startsWith('/api/public/media/pub1/')).toBe(true);
    expect(path).not.toMatch(/\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|map|woff2?)$/);
  });
});
