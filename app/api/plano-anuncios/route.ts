import { NextResponse, connection } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { generateAdPlan } from '@/lib/ad-plan/generate';
import { applyEdit } from '@/lib/ad-plan/logic';
import { adProvider, adSearch, findAdPlan, loadAdBrief, loadAdContext, loadAdHistory, saveAnalysis, saveEdit } from '@/lib/ad-plan/server';
import { AD_ORIGINS, type AdOrigin, type AdPlanEdit } from '@/lib/ad-plan/types';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';

// Plano de anúncios: só analisa e guarda o que o dono aprova. Nada é anunciado. Contrato em lib/ad-plan/types.ts.
export const maxDuration = 300;

function target(origem: unknown, id: unknown): { origem: AdOrigin; id: string } {
  if (!(AD_ORIGINS as readonly unknown[]).includes(origem) || typeof id !== 'string' || !id || id.length > 60) throw new ApiError('Pedido inválido.', 400);
  return { origem: origem as AdOrigin, id };
}

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const query = new URL(req.url).searchParams;
    const { origem, id } = target(query.get('origem'), query.get('id'));
    const workspaceId = await currentWorkspaceId();
    await loadAdBrief(workspaceId, origem, id);
    return NextResponse.json({ plano: await findAdPlan(workspaceId, origem, id) });
  });
}

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const { origem, id } = target(body.origem, body.id);
      const workspaceId = await currentWorkspaceId();
      const brief = await loadAdBrief(workspaceId, origem, id);
      const { brand, ficha } = await loadAdContext(workspaceId);
      const historico = await loadAdHistory(workspaceId);
      const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const plan = await generateAdPlan({ brief, brand, ficha, historico, today, provider: adProvider(), search: adSearch, complete: completeText, workspaceId });
      return NextResponse.json({ plano: await saveAnalysis(workspaceId, origem, id, plan) });
    })
  );
}

export async function PATCH(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    const { origem, id } = target(body.origem, body.id);
    const item = body.item as AdPlanEdit['item'];
    const todos = body.todos === true;
    if (!todos && (typeof item?.id !== 'string' || (item.valor !== undefined && typeof item.valor !== 'string') || (item.aprovado !== undefined && typeof item.aprovado !== 'boolean'))) {
      throw new ApiError('Pedido inválido.', 400);
    }
    const workspaceId = await currentWorkspaceId();
    const plan = await findAdPlan(workspaceId, origem, id);
    if (!plan) throw new ApiError('Plano não encontrado.', 404);
    return NextResponse.json({ plano: await saveEdit(workspaceId, applyEdit(plan, { item, todos })) });
  });
}
