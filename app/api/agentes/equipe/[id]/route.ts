import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { agentInfo, isAgentId } from '@/lib/agents/roster';
import { buildAgentDetail } from '@/lib/agents/team-view';
import { parsePeriod, periodStart } from '@/lib/ai/usage-view';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getPrisma } from '@/lib/prisma';

// O detalhe de um agente no período (?periodo=): cartão, últimas tarefas, últimos erros (só mensagem curta, sem segredo) e
// custo por dia. Atrás do login (proxy.ts) e só da empresa do pedido.

type Context = { params: Promise<{ id: string }> };

const MAX_ROWS = 100_000;

export async function GET(req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const { id } = await context.params;
    if (!isAgentId(id)) throw new ApiError('Agente não encontrado.', 404);
    const period = parsePeriod(new URL(req.url).searchParams.get('periodo'));
    const now = new Date();
    const workspaceId = await currentWorkspaceId();
    const since = { gte: periodStart(period, now) };
    const prisma = getPrisma();
    const [usage, taskDetails, suggestions, settings] = await Promise.all([
      prisma.aiUsage.findMany({
        where: { workspaceId, createdAt: since, task: { in: [...agentInfo(id).tarefasIa] } },
        select: { task: true, provider: true, model: true, inputTokens: true, outputTokens: true, costMicroUsd: true, ms: true, ok: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_ROWS
      }),
      prisma.agentTask.findMany({
        where: { workspaceId, agent: id, createdAt: since },
        select: { id: true, requestId: true, agent: true, kind: true, titulo: true, estado: true, nota: true, createdAt: true, decididaEm: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_ROWS
      }),
      prisma.agentSuggestion.findMany({ where: { workspaceId, agent: id, createdAt: since }, select: { agent: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: MAX_ROWS }),
      prisma.agentSetting.findMany({ where: { workspaceId, agent: id }, select: { agent: true, autonomia: true, ativo: true } })
    ]);
    return NextResponse.json(buildAgentDetail({ agent: id, period, now, usage, taskDetails, suggestions, settings }));
  });
}
