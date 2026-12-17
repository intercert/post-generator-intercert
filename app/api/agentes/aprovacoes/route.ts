import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { isAgentId } from '@/lib/agents/roster';
import { buildInboxResponse, isTaskKind } from '@/lib/agents/inbox';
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
    const items = await loadInbox(workspaceId);
    return NextResponse.json(buildInboxResponse(items, { agente, tipo }));
  });
}
