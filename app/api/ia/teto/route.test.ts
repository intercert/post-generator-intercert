// GET e PUT /api/ia/teto com o banco simulado: grava na empresa do pedido e recusa valor inválido.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ row: null as null | { monthlyLimitCents: number | null; alertPct: number }, upsert: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  getPrisma: () => ({
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    aiSpendLimit: { findUnique: async () => h.row, upsert: h.upsert },
    aiUsage: { aggregate: async () => ({ _sum: { costMicroUsd: 3_000_000 } }) }
  })
}));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET, PUT } from './route';

const put = (body: unknown) => PUT(new Request('http://x/api/ia/teto', { method: 'PUT', body: JSON.stringify(body) }));

beforeEach(() => {
  h.row = null;
  h.upsert.mockReset().mockImplementation(async ({ create }) => {
    h.row = create;
  });
});

describe('/api/ia/teto', () => {
  it('sem linha gravada não há limite, mas o gasto do mês aparece', async () => {
    expect(await (await GET()).json()).toEqual({ limitUsd: null, alertPct: 80, spentUsd: 3, pct: null, level: 'sem_limite' });
  });

  it('grava em centavos na empresa do pedido e devolve a situação', async () => {
    const body = await (await put({ limitUsd: '3,50', alertPct: 70 })).json();
    expect(h.upsert.mock.calls[0][0].create).toEqual({ workspaceId: 'workspace-teste', monthlyLimitCents: 350, alertPct: 70 });
    expect(body).toMatchObject({ limitUsd: 3.5, level: 'perto' });
  });

  it('valor inválido vira 400 sem gravar', async () => {
    const res = await put({ limitUsd: -2 });
    expect(res.status).toBe(400);
    expect(h.upsert).not.toHaveBeenCalled();
  });
});
