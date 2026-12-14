// A única rota sem login do app. Prova que só serve com a assinatura certa e dentro da validade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 6).toString('base64');
  return { jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) as Uint8Array | null };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ publication: { findUnique: async () => (h.jpeg ? { jpeg: Buffer.from(h.jpeg) } : null) } }) }));
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET } from '@/app/api/public/media/[id]/[token]/route';
import { signMediaToken } from '@/lib/publishing/media-token';

const get = (id: string, token: string) => GET(new Request('http://localhost/x'), { params: Promise.resolve({ id, token }) });

beforeEach(() => {
  h.jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('/api/public/media (E02-REQ-04)', () => {
  it('assinatura válida: 200 com o JPEG e sem cache', async () => {
    const res = await get('pub1', signMediaToken('pub1'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  });

  it('assinatura de outra publicação, adulterada ou lixo: 403 igual', async () => {
    const bons = signMediaToken('pub1');
    for (const [id, token] of [['pub2', bons], ['pub1', bons.slice(0, -1) + (bons.endsWith('0') ? '1' : '0')], ['pub1', 'lixo']] as const) {
      const res = await get(id, token);
      expect(res.status).toBe(403);
      expect(await res.text()).toBe('Endereço inválido ou vencido.');
    }
  });

  it('endereço vencido: 403', async () => {
    const token = signMediaToken('pub1');
    vi.setSystemTime(new Date('2026-12-14T13:30:00Z'));
    expect((await get('pub1', token)).status).toBe(403);
  });

  it('assinatura boa mas publicação inexistente: 403, sem dar pista', async () => {
    h.jpeg = null;
    const res = await get('pub1', signMediaToken('pub1'));
    expect(res.status).toBe(403);
  });

  it('sem chave de cifra no servidor: 403 (não revela a configuração)', async () => {
    const token = signMediaToken('pub1');
    const key = process.env.TOKEN_ENCRYPTION_KEY;
    delete process.env.TOKEN_ENCRYPTION_KEY;
    try {
      expect((await get('pub1', token)).status).toBe(403);
    } finally {
      process.env.TOKEN_ENCRYPTION_KEY = key;
    }
  });
});
