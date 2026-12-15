// Teste da rota "Conferir agora" com o banco (Prisma) e a Meta simulados: sem rede, sem banco e sem chave de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'EAAa-token-de-teste-' + 'v'.repeat(40);
const ID = '17841400000000001';

const h = vi.hoisted(() => {
  const key = Buffer.alloc(32, 3).toString('base64');
  process.env.TOKEN_ENCRYPTION_KEY = key;
  const rows: Array<Record<string, unknown>> = [];
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: {
      findFirst: async ({ where }: { where: { workspaceId: string } }) => rows.find((r) => r.workspaceId === where.workspaceId) ?? null,
      updateMany: async ({ where, data }: { where: { workspaceId: string; tokenCifrado: string }; data: Record<string, unknown> }) => {
        const hit = rows.filter((r) => r.workspaceId === where.workspaceId && r.tokenCifrado === where.tokenCifrado);
        for (const r of hit) Object.assign(r, data);
        return { count: hit.length };
      }
    }
  };
  return { rows, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));

import { POST } from '@/app/api/instagram/account/verificar/route';
import { encryptToken } from '@/lib/publishing/token-vault';

const post = () => POST();
const metaReply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  h.rows.length = 0;
  h.rows.push({
    workspaceId: 'workspace-teste',
    igUserId: ID,
    username: 'intercertsolucoes',
    tokenCifrado: encryptToken(TOKEN, Buffer.from(process.env.TOKEN_ENCRYPTION_KEY!, 'base64')),
    estado: 'conectada',
    motivo: null,
    createdAt: new Date('2026-12-14T12:00:00Z')
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/instagram/account/verificar', () => {
  it('E01-REQ-07/10: token recusado marca a conta vencida, devolve o motivo e não traz o token', async () => {
    const fetchMock = metaReply(400, { error: { message: `Error validating access token: Session has expired ${TOKEN}`, code: 190 } });
    vi.stubGlobal('fetch', fetchMock);
    const res = await post();
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ conectada: true, estado: 'vencida' });
    expect(text).toContain('código 190');
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('tokenCifrado');
    expect(h.rows[0]).toMatchObject({ estado: 'vencida' });
    expect(String(h.rows[0].motivo)).not.toContain(TOKEN);
    // só leu o perfil: uma chamada GET, nada de publicar
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown as [string])[0])).toContain(`/${ID}?`);
  });

  it('E01-REQ-13: a Meta aceita o token de uma conta marcada: volta a conectada', async () => {
    Object.assign(h.rows[0], { estado: 'revogada', motivo: 'antigo' });
    vi.stubGlobal('fetch', metaReply(200, { id: ID, username: 'intercertsolucoes' }));
    const body = await (await post()).json();
    expect(body).toMatchObject({ conectada: true, estado: 'conectada', motivo: null });
    expect(h.rows[0]).toMatchObject({ estado: 'conectada', motivo: null });
  });

  it('E01-REQ-11: falha de permissão da Meta devolve o erro e não muda o estado', async () => {
    vi.stubGlobal('fetch', metaReply(400, { error: { message: 'Permissions error', code: 200 } }));
    const res = await post();
    expect(res.status).toBe(400);
    expect(h.rows[0]).toMatchObject({ estado: 'conectada', motivo: null });
  });

  it('E01-REQ-11: a Meta fora do ar devolve 502 e não muda o estado', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect((await post()).status).toBe(502);
    expect(h.rows[0]).toMatchObject({ estado: 'conectada' });
  });

  it('sem conta conectada: 400 que manda conectar', async () => {
    h.rows.length = 0;
    const res = await post();
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('Conecte o Instagram');
  });
});
