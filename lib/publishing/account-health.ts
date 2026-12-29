// Saúde da conta do Instagram (INV-6): quando a Meta recusa o token guardado, a conta vira `vencida` ou `revogada`
// com o motivo, e a tela avisa. Sem Next e sem Prisma: o repositório e o provedor entram por parâmetro.
// O token só existe em texto puro dentro de checkAccount; o que sai é sempre um AccountView.
import { ApiError } from '@/lib/api-error';
import { MetaRefusal } from '@/lib/publishing/instagram-meta';
import { viewOf, type AccountRepo, type StoredAccount } from '@/lib/publishing/instagram-account';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { AccountView, PublishingProvider } from '@/lib/publishing/types';

/** Código da Meta para token inválido, vencido ou revogado. As demais recusas (10, 200, 102...) não mexem na conta. */
const TOKEN_REFUSED_CODE = 190;
const MAX_REASON_LENGTH = 1000;

export function isTokenRefusal(error: unknown): error is MetaRefusal {
  return error instanceof MetaRefusal && error.code === TOKEN_REFUSED_CODE;
}

/** `vencida` quando o texto da Meta diz "expired"; senão `revogada`. O motivo gravado traz o texto inteiro da Meta. */
export function refusalState(error: MetaRefusal): 'vencida' | 'revogada' {
  return /expired/i.test(error.detail) ? 'vencida' : 'revogada';
}

/**
 * Marca a conta se `error` for a recusa do token. Só vale para o token que falhou: se o dono reconectou no meio,
 * o repositório não encontra a linha antiga e a conta nova fica como está. Nunca lança (não pode esconder o erro original).
 */
export async function markRefused(accounts: AccountRepo, workspaceId: string, account: StoredAccount, error: unknown): Promise<boolean> {
  if (!isTokenRefusal(error)) return false;
  try {
    return await accounts.markState(workspaceId, account.tokenCifrado, refusalState(error), error.message.slice(0, MAX_REASON_LENGTH));
  } catch {
    console.error('Não foi possível marcar o estado da conta do Instagram.');
    return false;
  }
}

/**
 * Devolve o mesmo provedor, mas toda recusa de token numa chamada marca a conta (E01-REQ-07) e o erro segue adiante.
 * Use depois de saber qual conta fornece o token, para publicar, agendar e coletar números.
 */
export function guardProvider<P extends object>(
  provider: P,
  ctx: { accounts: AccountRepo; workspaceId: string; account: StoredAccount }
): P {
  const guarded: Record<string, unknown> = {};
  for (const [name, member] of Object.entries(provider)) {
    if (typeof member !== 'function') {
      guarded[name] = member;
      continue;
    }
    guarded[name] = async (...args: unknown[]) => {
      try {
        return await (member as (...a: unknown[]) => unknown).apply(provider, args);
      } catch (error) {
        await markRefused(ctx.accounts, ctx.workspaceId, ctx.account, error);
        throw error;
      }
    };
  }
  return guarded as P;
}

interface CheckArgs {
  repo: AccountRepo;
  provider: Pick<PublishingProvider, 'verificarConta'>;
  workspaceId: string;
  env?: Env;
}

/**
 * "Conferir agora": pergunta à Meta pelo perfil com o token guardado (não publica nada nem gasta cota).
 * Token recusado marca a conta; token aceito de uma conta marcada a devolve a `conectada`. Outras falhas sobem como
 * erro e deixam o estado como está (E01-REQ-11).
 */
export async function checkAccount({ repo, provider, workspaceId, env }: CheckArgs): Promise<AccountView> {
  const key = readEncryptionKey(env);
  const account = await repo.find(workspaceId);
  if (!account) throw new ApiError('Conecte o Instagram antes de conferir a conta (Ajustes > Instagram).', 400);

  try {
    await provider.verificarConta(decryptToken(account.tokenCifrado, key), account.igUserId);
  } catch (error) {
    if (!isTokenRefusal(error)) throw error;
    await markRefused(repo, workspaceId, account, error);
    return viewOf(await repo.find(workspaceId));
  }

  if (account.estado === 'vencida' || account.estado === 'revogada') {
    await repo.markState(workspaceId, account.tokenCifrado, 'conectada', null);
    return viewOf(await repo.find(workspaceId));
  }
  return viewOf(account);
}
