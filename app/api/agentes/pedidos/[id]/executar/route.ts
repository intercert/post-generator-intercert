import { NextResponse } from 'next/server';
import { parseProvider } from '@/lib/ai-clients';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { parseOrderId, runOrder } from '@/lib/agents/orders';
import { executorDeps, hasTextAi, orderRepo } from '@/lib/agents/orders-server';

// Roda as tarefas pendentes do pedido, uma a uma, na ordem do plano: o Redator escreve, o Revisor de marca confere. O que
// sai de cada tarefa espera a decisão do dono (AD-8); esta rota nunca cria Post, publica nem agenda, e não gera imagem.
// A IA demora, então responde 200 na hora e manda espaços até terminar (erros vão no corpo, como { error }).
export const maxDuration = 300;

type Context = { params: Promise<{ id: string }> };

/** Corpo opcional: { provider?, refazer?: true } (refazer volta as tarefas que falharam para a fila). */
export async function POST(req: Request, context: Context) {
  return withKeepAlive(() =>
    handle(async () => {
      const id = parseOrderId((await context.params).id);
      const body = await req.json().catch(() => ({}) as unknown);
      const options = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
      const provider = parseProvider(options.provider, 'claude');
      if (!hasTextAi()) throw new ApiError('Nenhuma IA de texto está configurada. Adicione uma chave de API no servidor.', 503);

      const workspaceId = await currentWorkspaceId();
      const repo = orderRepo();
      const result = await runOrder(repo, await executorDeps(repo, workspaceId, provider), id, { retryFailed: options.refazer === true });
      return NextResponse.json(result);
    })
  );
}
