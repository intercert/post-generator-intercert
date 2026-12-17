import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { isAgentId } from '@/lib/agents/roster';
import { buildInboxResponse, isTaskKind, withClientStatus, type InboxItem } from '@/lib/agents/inbox';
import { statusByTask } from '@/lib/agents/client-approval';
import { canSendToClient, taskIdOf } from '@/lib/agents/client-approval-view';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { loadInbox } from '@/lib/agents/inbox-repo';

/**
 * A caixa de Aprovações: tudo o que os agentes produziram e espera o dono, os mais novos primeiro. `?agente=` e `?tipo=`
 * filtram os itens; `total` e `filtros` contam a caixa toda. Só lê: nada aqui decide, publica nem agenda (AD-8). Nenhuma
 * resposta traz chave de API.
 */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const agente = params.get('agente') || null;
    const tipo = params.get('tipo') || null;
    if (agente !== null && !isAgentId(agente)) throw new ApiError('Agente desconhecido.', 400);
    if (tipo !== null && !isTaskKind(tipo)) throw new ApiError('Tipo desconhecido.', 400);
    const workspaceId = await currentWorkspaceId();
    const items = await withClientLinks(workspaceId, await loadInbox(workspaceId));
    return NextResponse.json(buildInboxResponse(items, { agente, tipo }));
  });
}

/** O selo "Cliente aprovou / pediu ajustes" dos itens de arte e post. Se a leitura falhar (tabela ainda sem migração), a caixa abre sem ele. */
async function withClientLinks(workspaceId: string, items: InboxItem[]): Promise<InboxItem[]> {
  const ids = items.filter(canSendToClient).map(taskIdOf).filter((id): id is string => id !== null);
  if (ids.length === 0) return items;
  try {
    return withClientStatus(items, await statusByTask(approvalDeps(), workspaceId, ids));
  } catch (error) {
    console.error('Não foi possível ler os links do cliente:', error);
    return items;
  }
}
