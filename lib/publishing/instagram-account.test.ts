import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import {
  connectAccount,
  disconnectAccount,
  getAccount,
  parseConnectInput,
  readStoredToken,
  type AccountRepo,
  type StoredAccount
} from '@/lib/publishing/instagram-account';
import type { PublishingProvider } from '@/lib/publishing/types';

const TOKEN = 'EAAa-token-de-teste-' + 'z'.repeat(40);
const ID = '17841400000000001';
const ENV = { TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64') };

function memoryRepo() {
  const rows = new Map<string, StoredAccount>();
  const repo: AccountRepo = {
    async find(workspaceId) {
      return rows.get(workspaceId) ?? null;
    },
    async replace(workspaceId, data) {
      const row: StoredAccount = { ...data, estado: 'conectada', motivo: null, createdAt: new Date('2026-12-14T12:00:00Z') };
      rows.set(workspaceId, row);
      return row;
    },
    async remove(workspaceId) {
      rows.delete(workspaceId);
    },
    async markState(workspaceId, tokenCifrado, estado, motivo) {
      const row = rows.get(workspaceId);
      if (!row || row.tokenCifrado !== tokenCifrado) return false;
      rows.set(workspaceId, { ...row, estado, motivo });
      return true;
    }
  };
  return { repo, rows };
}

const okProvider: Pick<PublishingProvider, 'verificarConta'> = { verificarConta: async (_t, id) => ({ igUserId: id, username: 'intercertsolucoes' }) };
const refusingProvider: Pick<PublishingProvider, 'verificarConta'> = {
  verificarConta: async () => {
    throw new ApiError('A Meta recusou o pedido. (código 190)', 400);
  }
};

describe('conta do Instagram', () => {
  it('E01-REQ-01: conecta e guarda o token cifrado, diferente do texto enviado', async () => {
    const { repo, rows } = memoryRepo();
    await connectAccount({ repo, provider: okProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV });
    const row = rows.get('w1');
    expect(row?.username).toBe('intercertsolucoes');
    expect(row?.tokenCifrado).not.toContain(TOKEN);
    expect(await readStoredToken(repo, 'w1', ENV)).toBe(TOKEN);
  });

  it('E01-REQ-02: a visão devolvida não traz o token, nem cifrado', async () => {
    const { repo, rows } = memoryRepo();
    const view = await connectAccount({ repo, provider: okProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV });
    const json = JSON.stringify({ view, lida: await getAccount(repo, 'w1') });
    expect(json).not.toContain(TOKEN);
    expect(json).not.toContain(rows.get('w1')!.tokenCifrado);
    expect(json).not.toContain('tokenCifrado');
  });

  it('E01-REQ-03/04: a Meta recusa, nada é gravado e o motivo sobe', async () => {
    const { repo, rows } = memoryRepo();
    await expect(
      connectAccount({ repo, provider: refusingProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV })
    ).rejects.toThrow(/código 190/);
    expect(rows.size).toBe(0);
  });

  it('E01-REQ-09: sem a chave de cifra nada é gravado e a Meta nem é consultada', async () => {
    const { repo, rows } = memoryRepo();
    const verificarConta = vi.fn(okProvider.verificarConta);
    const error = await connectAccount({
      repo,
      provider: { verificarConta },
      workspaceId: 'w1',
      body: { token: TOKEN, igUserId: ID },
      env: {}
    }).catch((e: unknown) => e as ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(verificarConta).not.toHaveBeenCalled();
    expect(rows.size).toBe(0);
  });

  it('E01-REQ-05: mostra o perfil e o estado; sem conta, não conectada', async () => {
    const { repo } = memoryRepo();
    expect(await getAccount(repo, 'w1')).toEqual({ conectada: false });
    await connectAccount({ repo, provider: okProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV });
    expect(await getAccount(repo, 'w1')).toMatchObject({ conectada: true, username: 'intercertsolucoes', estado: 'conectada' });
  });

  it('E01-REQ-06: desconectar apaga a conta e o token', async () => {
    const { repo, rows } = memoryRepo();
    await connectAccount({ repo, provider: okProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV });
    expect(await disconnectAccount(repo, 'w1')).toEqual({ conectada: false });
    expect(rows.size).toBe(0);
    expect(await readStoredToken(repo, 'w1', ENV)).toBeNull();
  });

  it('INV-3: a conta de uma empresa não aparece na outra', async () => {
    const { repo } = memoryRepo();
    await connectAccount({ repo, provider: okProvider, workspaceId: 'w1', body: { token: TOKEN, igUserId: ID }, env: ENV });
    expect(await getAccount(repo, 'w2')).toEqual({ conectada: false });
  });

  describe('entrada', () => {
    it('limpa espaços, quebras de linha e aspas do token', () => {
      expect(parseConnectInput({ token: `  "${TOKEN}"\n`, igUserId: ` ${ID} ` })).toEqual({ token: TOKEN, igUserId: ID });
    });

    it('recusa token curto e ID com letras', () => {
      expect(() => parseConnectInput({ token: 'curto', igUserId: ID })).toThrow(/token inteiro/);
      expect(() => parseConnectInput({ token: TOKEN, igUserId: 'abc' })).toThrow(/só números/);
      expect(() => parseConnectInput({ igUserId: ID })).toThrow(ApiError);
    });
  });
});
