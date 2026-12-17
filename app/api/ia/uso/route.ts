import { NextResponse, connection } from 'next/server';
import { parseDailyLimit } from '@/lib/ai/budget';
import { parsePeriod, periodStart, summarizeUsage } from '@/lib/ai/usage-view';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getPrisma } from '@/lib/prisma';

// Uso e custo estimado de IA da empresa atual no período (?periodo=7d|30d|90d). Atrás do login (proxy.ts). A resposta só
// traz totais: nenhum prompt, resposta, chave nem linha individual.

const MAX_ROWS = 100_000;

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const period = parsePeriod(new URL(req.url).searchParams.get('periodo'));
    const now = new Date();
    const workspaceId = await currentWorkspaceId();
    const rows = await getPrisma().aiUsage.findMany({
      where: { workspaceId, createdAt: { gte: periodStart(period, now) } },
      select: { task: true, provider: true, model: true, inputTokens: true, outputTokens: true, costMicroUsd: true, ms: true, ok: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: MAX_ROWS
    });
    return NextResponse.json(summarizeUsage(rows, { period, now, limitUsd: parseDailyLimit(process.env.AI_DAILY_LIMIT_USD) }));
  });
}
