import { NextResponse, connection } from 'next/server';
import { parseProvider } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { createOrder } from '@/lib/agents/orders';
import { hasTextAi, orderRepo } from '@/lib/agents/orders-server';

// Pedidos à agência. POST cria o pedido e o COORDENADOR monta o plano (as tarefas dos agentes); nada é escrito nem
// publicado aqui: a execução é POST /api/agentes/pedidos/[id]/executar, e o que os agentes entregam espera o dono (AD-8).
// Uma campanha pode pedir uma IA para dividir os posts; por isso o POST responde 200 na hora e manda espaços até
// terminar (erros vão no corpo, como { error }). Nenhuma resposta traz chave de API.
export const maxDuration = 60;

/** Corpo: { briefing: { objetivo, tema?, formato?, publico?, prazo?, observacoes? }, provider? }. */
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const provider = parseProvider(body.provider, 'gemini');
      const workspaceId = await currentWorkspaceId();
      const created = await createOrder(orderRepo(), workspaceId, body.briefing ?? body, { complete: hasTextAi() ? completeText : undefined, provider });
      return NextResponse.json(created);
    })
  );
}

/** Os pedidos mais recentes da empresa, com a contagem de tarefas por estado e o andamento de cada agente. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ pedidos: await orderRepo().listRequests(workspaceId) });
  });
}
