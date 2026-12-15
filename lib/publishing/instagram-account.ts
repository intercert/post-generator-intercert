// Conectar, ver e desconectar a conta do Instagram de uma empresa. Sem Next e sem Prisma: o repositório e o
// provedor entram por parâmetro, então os testes rodam sem banco e sem rede. O token só existe aqui em texto puro
// durante a conexão; o que sai para o navegador é sempre um AccountView.
import { ApiError } from '@/lib/api-error';
import { decryptToken, encryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { AccountView, InstagramEstado, PublishingProvider } from '@/lib/publishing/types';

/** Linha da conta como o banco a guarda. Esta forma NUNCA vai ao navegador. */
export interface StoredAccount {
  igUserId: string;
  username: string;
  tokenCifrado: string;
  estado: InstagramEstado;
  motivo: string | null;
  createdAt: Date;
}

export interface AccountRepo {
  find(workspaceId: string): Promise<StoredAccount | null>;
  /** Uma conta por empresa na tela: grava a nova no lugar da anterior. */
  replace(workspaceId: string, data: { igUserId: string; username: string; tokenCifrado: string }): Promise<StoredAccount>;
  remove(workspaceId: string): Promise<void>;
  /**
   * Muda o estado e o motivo da conta que ainda tem este token cifrado. Devolve false se a conta foi trocada ou
   * apagada nesse meio tempo (então nada muda).
   */
  markState(workspaceId: string, tokenCifrado: string, estado: InstagramEstado, motivo: string | null): Promise<boolean>;
}

const MIN_TOKEN_LENGTH = 20;
const MAX_TOKEN_LENGTH = 2000;

/** Token e ID vindos do corpo do pedido, limpos de espaços, quebras de linha e aspas. */
export function parseConnectInput(body: Record<string, unknown>): { token: string; igUserId: string } {
  const token = typeof body.token === 'string' ? body.token.replace(/\s+/g, '').replace(/^["']+|["']+$/g, '') : '';
  const igUserId = typeof body.igUserId === 'string' ? body.igUserId.replace(/\s+/g, '') : '';
  if (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) {
    throw new ApiError('Cole o token inteiro, como a Meta o mostrou.', 400);
  }
  if (!/^\d{5,25}$/.test(igUserId)) {
    throw new ApiError('O ID da conta do Instagram tem só números. Confira o que foi colado.', 400);
  }
  return { token, igUserId };
}

export function viewOf(row: StoredAccount | null): AccountView {
  if (!row) return { conectada: false };
  return {
    conectada: true,
    igUserId: row.igUserId,
    username: row.username,
    estado: row.estado,
    motivo: row.motivo,
    conectadaEm: row.createdAt.toISOString()
  };
}

export async function getAccount(repo: AccountRepo, workspaceId: string): Promise<AccountView> {
  return viewOf(await repo.find(workspaceId));
}

interface ConnectArgs {
  repo: AccountRepo;
  provider: Pick<PublishingProvider, 'verificarConta'>;
  workspaceId: string;
  body: Record<string, unknown>;
  env?: Env;
}

export async function connectAccount({ repo, provider, workspaceId, body, env }: ConnectArgs): Promise<AccountView> {
  // Sem chave de cifra nada é gravado, e a Meta nem é consultada
  const key = readEncryptionKey(env);
  const { token, igUserId } = parseConnectInput(body);
  const verified = await provider.verificarConta(token, igUserId);
  const saved = await repo.replace(workspaceId, {
    igUserId: verified.igUserId,
    username: verified.username,
    tokenCifrado: encryptToken(token, key)
  });
  return viewOf(saved);
}

export async function disconnectAccount(repo: AccountRepo, workspaceId: string): Promise<AccountView> {
  await repo.remove(workspaceId);
  return { conectada: false };
}

/** Token em texto puro, só para uso interno do servidor (publicar, renovar). Nunca devolva isto em uma resposta. */
export async function readStoredToken(repo: AccountRepo, workspaceId: string, env?: Env): Promise<string | null> {
  const row = await repo.find(workspaceId);
  return row ? decryptToken(row.tokenCifrado, readEncryptionKey(env)) : null;
}
