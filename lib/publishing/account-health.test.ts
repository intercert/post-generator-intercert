// Saúde da conta (INV-6): recusa do token marca a conta; outras falhas não; "Conferir agora". Sem rede e sem banco.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { checkAccount, guardProvider, isTokenRefusal, markRefused, refusalState } from '@/lib/publishing/account-health';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { MetaRefusal } from '@/lib/publishing/instagram-meta';
import { encryptToken } from '@/lib/publishing/token-vault';

const TOKEN = 'EAAa-token-de-teste-' + 'h'.repeat(40);
const KEY = Buffer.alloc(32, 5);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64') };
const NOW = new Date('2026-12-15T12:00:00Z');

const refusal = (detail = 'Error validating access token: Session has expired on Monday', code = 190) =>
  new MetaRefusal(`O token foi recusado pela Meta. Resposta da Meta: ${detail} (código ${code})`, code, detail);

/** Repositório em memória de uma conta só, com marcação que só vale para o mesmo token cifrado. */
function memoryRepo(initial: Partial<StoredAccount> | null = {}) {
  let row: StoredAccount | null =
    initial === null
      ? null
      : { igUserId: '17841400000000001', username: 'intercertsolucoes', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: NOW, ...initial };
  const repo: AccountRepo = {
    find: async () => row,
    replace: vi.fn(),
    remove: vi.fn(),
    markState: vi.fn(async (_w, tokenCifrado, estado, motivo) => {
      if (!row || row.tokenCifrado !== tokenCifrado) return false;
      row = { ...row, estado, motivo };
      return true;
    })
  };
  return { repo, get row() { return row; }, replaceWith: (next: StoredAccount) => { row = next; } };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('E01-REQ-07 classificação da recusa', () => {
  it('só o código 190 é recusa do token', () => {
    expect(isTokenRefusal(refusal())).toBe(true);
    for (const code of [10, 200, 102, 100, 4, 17]) expect(isTokenRefusal(refusal('x', code))).toBe(false);
    expect(isTokenRefusal(new ApiError('Não foi possível falar com a Meta agora.', 502))).toBe(false);
    expect(isTokenRefusal(new Error('boom'))).toBe(false);
  });

  it('"expired" no texto da Meta é vencida; o resto é revogada', () => {
    expect(refusalState(refusal('Session has expired on Monday'))).toBe('vencida');
    expect(refusalState(refusal('Error validating access token: The session has been invalidated because the user changed their password'))).toBe('revogada');
    expect(refusalState(refusal(''))).toBe('revogada');
  });
});

describe('E01-REQ-07 e E01-REQ-11 markRefused', () => {
  it('marca a conta com o estado e o motivo da Meta', async () => {
    const m = memoryRepo();
    expect(await markRefused(m.repo, 'w1', m.row!, refusal())).toBe(true);
    expect(m.row).toMatchObject({ estado: 'vencida' });
    expect(m.row?.motivo).toContain('Session has expired');
  });

  it.each([
    ['rede', new ApiError('Não foi possível falar com a Meta agora.', 502)],
    ['permissão (10)', refusal('Permission denied', 10)],
    ['permissão (200)', refusal('Permissions error', 200)],
    ['limite (4)', refusal('Application request limit reached', 4)],
    ['erro qualquer', new Error('boom')]
  ])('falha de %s mantém o estado', async (_nome, error) => {
    const m = memoryRepo();
    expect(await markRefused(m.repo, 'w1', m.row!, error)).toBe(false);
    expect(m.repo.markState).not.toHaveBeenCalled();
    expect(m.row).toMatchObject({ estado: 'conectada', motivo: null });
  });

  it('só vale para o mesmo token: se o dono reconectou no meio, a conta nova não é marcada', async () => {
    const m = memoryRepo();
    const old = m.row!;
    m.replaceWith({ ...old, tokenCifrado: encryptToken('EAAa-token-novo-' + 'n'.repeat(40), KEY) });
    expect(await markRefused(m.repo, 'w1', old, refusal())).toBe(false);
    expect(m.row).toMatchObject({ estado: 'conectada', motivo: null });
  });

  it('um erro do banco ao marcar não esconde o erro original nem vaza dados', async () => {
    const m = memoryRepo();
    m.repo.markState = vi.fn(async () => {
      throw new Error(`falha com ${m.row!.tokenCifrado}`);
    });
    await expect(markRefused(m.repo, 'w1', m.row!, refusal())).resolves.toBe(false);
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain(m.row!.tokenCifrado);
  });
});

describe('E01-REQ-07 guardProvider', () => {
  it('marca a conta na recusa e repete o erro; sem recusa, passa direto', async () => {
    const m = memoryRepo();
    const original = refusal();
    const inner = { lerLimite: vi.fn(async () => ({ usado: 1, total: 100 })), criarConteiner: vi.fn(async () => { throw original; }) };
    const guarded = guardProvider(inner, { accounts: m.repo, workspaceId: 'w1', account: m.row! });

    expect(await guarded.lerLimite()).toEqual({ usado: 1, total: 100 });
    expect(m.row?.estado).toBe('conectada');
    await expect(guarded.criarConteiner()).rejects.toBe(original);
    expect(m.row?.estado).toBe('vencida');
  });
});

describe('E01-REQ-10 a E01-REQ-13 checkAccount (Conferir agora)', () => {
  const provider = (impl: () => Promise<unknown>) => ({ verificarConta: vi.fn(impl as never) });
  const ok = async () => ({ igUserId: '17841400000000001', username: 'intercertsolucoes' });

  it('token recusado marca a conta e devolve o estado com o motivo, sem publicar nada', async () => {
    const m = memoryRepo();
    const p = provider(async () => { throw refusal(); });
    const view = await checkAccount({ repo: m.repo, provider: p, workspaceId: 'w1', env: ENV });
    expect(view).toMatchObject({ conectada: true, estado: 'vencida' });
    expect(JSON.stringify(view)).toContain('Session has expired');
    expect(p.verificarConta).toHaveBeenCalledWith(TOKEN, '17841400000000001');
  });

  it('INV-2: a resposta nunca traz o token, em texto puro nem cifrado', async () => {
    const m = memoryRepo({ estado: 'vencida', motivo: 'x' });
    const view = JSON.stringify(await checkAccount({ repo: m.repo, provider: provider(ok), workspaceId: 'w1', env: ENV }));
    expect(view).not.toContain(TOKEN);
    expect(view).not.toContain(m.row!.tokenCifrado);
  });

  it('E01-REQ-13: a Meta aceita o token de uma conta marcada: volta a conectada, sem motivo', async () => {
    const m = memoryRepo({ estado: 'revogada', motivo: 'antigo' });
    const view = await checkAccount({ repo: m.repo, provider: provider(ok), workspaceId: 'w1', env: ENV });
    expect(view).toMatchObject({ conectada: true, estado: 'conectada', motivo: null });
    expect(m.row).toMatchObject({ estado: 'conectada', motivo: null });
  });

  it('conta já conectada e aceita: nada é gravado', async () => {
    const m = memoryRepo();
    await checkAccount({ repo: m.repo, provider: provider(ok), workspaceId: 'w1', env: ENV });
    expect(m.repo.markState).not.toHaveBeenCalled();
  });

  it('E01-REQ-11: rede, permissão ou limite sobem como erro e deixam o estado como está', async () => {
    for (const error of [new ApiError('Não foi possível falar com a Meta agora.', 502), refusal('Permission denied', 10), refusal('limit', 4)]) {
      const m = memoryRepo({ estado: 'vencida', motivo: 'antigo' });
      await expect(checkAccount({ repo: m.repo, provider: provider(async () => { throw error; }), workspaceId: 'w1', env: ENV })).rejects.toBe(error);
      expect(m.row).toMatchObject({ estado: 'vencida', motivo: 'antigo' });
    }
  });

  it('sem conta conectada: 400 que manda conectar', async () => {
    const error = await checkAccount({ repo: memoryRepo(null).repo, provider: provider(ok), workspaceId: 'w1', env: ENV }).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 400 });
    expect((error as ApiError).message).toContain('Conecte o Instagram');
  });

  it('sem a chave de cifra: 503, sem consultar a Meta', async () => {
    const p = provider(ok);
    await expect(checkAccount({ repo: memoryRepo().repo, provider: p, workspaceId: 'w1', env: {} })).rejects.toMatchObject({ status: 503 });
    expect(p.verificarConta).not.toHaveBeenCalled();
  });
});
