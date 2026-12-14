import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    instagramAccount: { deleteMany: () => 'apagar', create: () => 'criar' },
    $transaction: h.transaction
  })
}));

import { prismaAccountRepo, withoutSecret } from '@/lib/publishing/account-repo';

const CIPHER = 'v1.aaaa.bbbb.' + 'c'.repeat(60);

describe('INV-2: erro do banco sem o valor cifrado', () => {
  it('tira o valor secreto da mensagem e mantém o código', () => {
    const error = Object.assign(new Error(`Invalid invocation: data: { tokenCifrado: "${CIPHER}" }`), { code: 'P2022', cause: new Error(CIPHER) });
    const clean = withoutSecret(error, CIPHER) as Error & { code?: string };
    expect(clean.message).not.toContain(CIPHER);
    expect(clean.message).toContain('[token cifrado]');
    expect(clean.code).toBe('P2022');
    expect(clean.cause).toBeUndefined();
  });

  it('o repositório relança o erro da gravação já limpo', async () => {
    h.transaction.mockRejectedValue(new Error(`falhou ao gravar ${CIPHER}`));
    const repo = prismaAccountRepo();
    const error = await repo.replace('w1', { igUserId: '123456', username: 'x', tokenCifrado: CIPHER }).then(
      () => null,
      (e: unknown) => e as Error
    );
    expect(error?.message).toBeDefined();
    expect(error?.message).not.toContain(CIPHER);
  });
});
