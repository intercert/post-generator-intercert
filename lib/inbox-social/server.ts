// Monta o contexto da caixa no servidor: a conta guardada, o provedor passado por guardProvider e o banco.
// O token só existe em texto puro aqui dentro; nenhuma resposta o leva ao navegador.
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId } from '@/lib/db';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';
import { guardProvider } from '@/lib/publishing/account-health';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { decryptToken, readEncryptionKey } from '@/lib/publishing/token-vault';
import { caixaProvider } from './meta';
import { prismaMarkRepo } from './repo';
import type { CaixaContext } from './service';

export async function caixaContext(): Promise<CaixaContext> {
  const workspaceId = await currentWorkspaceId();
  const accounts = prismaAccountRepo();
  const account = await accounts.find(workspaceId);
  if (!account) throw new ApiError('Conecte o Instagram antes de abrir a caixa (Ajustes > Instagram).', 400);
  return {
    workspaceId,
    token: decryptToken(account.tokenCifrado, readEncryptionKey()),
    account: { igUserId: account.igUserId, username: account.username },
    provider: guardProvider(caixaProvider(), { accounts, workspaceId, account }),
    marks: prismaMarkRepo(),
    leadContacts: async () => (await (await prismaLeadRepo()).list(workspaceId)).map((l) => (l.contato ?? '').toLowerCase())
  };
}
