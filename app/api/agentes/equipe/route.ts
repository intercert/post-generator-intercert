import { NextResponse, connection } from 'next/server';
import { buildTeamView } from '@/lib/agents/team-view';
import { parsePeriod, periodStart } from '@/lib/ai/usage-view';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getPrisma } from '@/lib/prisma';

// A visão da equipe no período (?periodo=7d|30d|90d): um cartão por agente com chamadas de IA, custo estimado, tarefas,
// recusas e autonomia. Atrás do login (proxy.ts) e só da empresa do pedido. A resposta só traz totais e contagens:
// nenhum prompt, resposta de IA, chave nem linha individual.

const MAX_ROWS = 100_000;

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const period = parsePeriod(new URL(req.url).searchParams.get('periodo'));
    const now = new Date();
    const workspaceId = await currentWorkspaceId();
    const since = { gte: periodStart(period, now) };
    const prisma = getPrisma();
    const [usage, tasks, suggestions, settings] = await Promise.all([
      prisma.aiUsage.findMany({
        where: { workspaceId, createdAt: since },
        select: { task: true, provider: true, model: true, inputTokens: true, outputTokens: true, costMicroUsd: true, ms: true, ok: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: MAX_ROWS
      }),
      prisma.agentTask.findMany({ where: { workspaceId, createdAt: since }, select: { agent: true, estado: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: MAX_ROWS }),
      prisma.agentSuggestion.findMany({ where: { workspaceId, createdAt: since }, select: { agent: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: MAX_ROWS }),
      prisma.agentSetting.findMany({ where: { workspaceId }, select: { agent: true, autonomia: true, ativo: true } })
    ]);
    return NextResponse.json(buildTeamView({ period, now, usage, tasks, suggestions, settings }));
  });
}
