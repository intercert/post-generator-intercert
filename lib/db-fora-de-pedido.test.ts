// Sem simular o Next: fora de um pedido da web o `cookies()` de verdade lança erro, e `currentWorkspaceId` tem de
// seguir para a empresa padrão. É o caso dos jobs do cron, dos scripts e dos outros testes.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: 'w-padrao' }), findUnique: async () => null } }) }));

import { currentWorkspaceId } from '@/lib/db';

describe('currentWorkspaceId fora de um pedido do Next', () => {
  it('devolve a empresa padrão', async () => {
    expect(await currentWorkspaceId()).toBe('w-padrao');
  });
});
