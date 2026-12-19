import { NextResponse, connection } from 'next/server';
import { monthlyBudgetStatus, saveMonthlyLimit } from '@/lib/ai/budget-guard';
import { parseMonthlyLimitInput } from '@/lib/ai/budget';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';

// Teto mensal de gasto com IA da empresa atual (tela Custos). Atrás do login (proxy.ts). O gasto é o custo ESTIMADO das
// chamadas do mês de São Paulo. GET devolve a situação; PUT `{ limitUsd: número | null, alertPct? }` grava (null = sem limite).

export async function GET() {
  await connection();
  return handle(async () => NextResponse.json(await monthlyBudgetStatus(await currentWorkspaceId(), new Date(), true)));
}

export async function PUT(req: Request) {
  return handle(async () => {
    const input = parseMonthlyLimitInput(await jsonBody(req));
    if ('error' in input) throw new ApiError(input.error, 400);
    const workspaceId = await currentWorkspaceId();
    await saveMonthlyLimit(workspaceId, input);
    return NextResponse.json(await monthlyBudgetStatus(workspaceId, new Date(), true));
  });
}
