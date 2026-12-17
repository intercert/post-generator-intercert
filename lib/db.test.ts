// currentWorkspaceId com o Next e o banco simulados: o cookie do cliente ativo só vale se a empresa existe e está ativa.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const state = {
    cookie: undefined as string | undefined,
    outsideRequest: false,
    rows: new Map<string, { id: string; clientProfile: { ativo: boolean } | null }>(),
    upserts: 0
  };
  const prisma = {
    workspace: {
      upsert: async () => {
        state.upserts++;
        return { id: 'w-padrao' };
      },
      findUnique: async ({ where }: { where: { id: string } }) => state.rows.get(where.id) ?? null
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
vi.mock('next/headers', () => ({
  cookies: async () => {
    if (h.state.outsideRequest) throw new Error('`cookies` was called outside a request scope.');
    return { get: (name: string) => (name === 'cliente_ativo' && h.state.cookie !== undefined ? { name, value: h.state.cookie } : undefined) };
  }
}));

import { currentWorkspaceId } from '@/lib/db';

beforeEach(() => {
  h.state.cookie = undefined;
  h.state.outsideRequest = false;
  h.state.rows.clear();
  h.state.rows.set('w-ana', { id: 'w-ana', clientProfile: { ativo: true } });
  h.state.rows.set('w-sem-ficha', { id: 'w-sem-ficha', clientProfile: null });
  h.state.rows.set('w-velho', { id: 'w-velho', clientProfile: { ativo: false } });
});

describe('currentWorkspaceId', () => {
  it('sem cookie: a empresa padrão', async () => {
    expect(await currentWorkspaceId()).toBe('w-padrao');
  });

  it('cookie de cliente ativo: o cliente do cookie, e a escolha não fica em memória entre pedidos', async () => {
    h.state.cookie = 'w-ana';
    expect(await currentWorkspaceId()).toBe('w-ana');
    h.state.cookie = undefined;
    expect(await currentWorkspaceId()).toBe('w-padrao');
    h.state.cookie = 'w-sem-ficha';
    expect(await currentWorkspaceId()).toBe('w-sem-ficha');
  });

  it('cookie de empresa que não existe: a padrão', async () => {
    h.state.cookie = 'w-fantasma';
    expect(await currentWorkspaceId()).toBe('w-padrao');
  });

  it('cookie de cliente inativo: a padrão', async () => {
    h.state.cookie = 'w-velho';
    expect(await currentWorkspaceId()).toBe('w-padrao');
  });

  it('fora de pedido da web (jobs, scripts): a padrão, sem erro', async () => {
    h.state.outsideRequest = true;
    h.state.cookie = 'w-ana';
    expect(await currentWorkspaceId()).toBe('w-padrao');
  });
});
