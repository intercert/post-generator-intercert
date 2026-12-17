import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { lookupPlan, requestPlan } from '@/lib/agents/publication-manager';
import { prismaPlanRepo, prismaPlanTaskRepo } from '@/lib/agents/publication-plan-repo';
import { isValidDate, parseSlot, type Slot } from '@/lib/calendar';
import { currentWorkspaceId, handle } from '@/lib/db';

// Agente Gerente de publicação: propõe QUANDO publicar um post do calendário que já tem arte. Só propõe (AD-8): estas rotas
// criam e leem o plano, e nenhuma aprova, agenda ou publica; quem agenda é o clique do dono em Aprovações. Ficam atrás do
// login (proxy.ts). Nenhuma resposta traz o token da conta, o JPEG nem o endereço assinado.

function readPost(source: { date?: unknown; slot?: unknown }): { date: string; slot: Slot } {
  if (!isValidDate(source.date)) throw new ApiError('Data inválida.', 400);
  const slot = source.slot === undefined ? 1 : parseSlot(source.slot);
  if (!slot) throw new ApiError('Posição inválida do post no dia.', 400);
  return { date: source.date, slot };
}

/**
 * Pede o plano de publicação de um post: `{ date, slot }`. Confere que o post tem arte e que a conta está conectada, propõe o
 * horário e deixa UM plano esperando o dono na caixa de Aprovações. Já há um plano esperando: 409. Algo impede (sem arte, sem
 * conta...): 422 com `{ error, bloqueio }`, e nada é gravado.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const { date, slot } = readPost(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const result = await requestPlan({ repo: prismaPlanRepo(), tasks: prismaPlanTaskRepo() }, workspaceId, date, slot);
    if (!result.ok) return NextResponse.json({ error: result.bloqueio.mensagem, bloqueio: result.bloqueio }, { status: 422 });
    return NextResponse.json({ plano: result.plano }, { status: 201 });
  });
}

/** O plano que espera o dono para o post (`?date=YYYY-MM-DD&slot=1`), ou o bloqueio que impede de pedir um. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const { date, slot } = readPost({ date: params.get('date') ?? '', slot: params.get('slot') ?? undefined });
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await lookupPlan({ repo: prismaPlanRepo(), tasks: prismaPlanTaskRepo() }, workspaceId, date, slot));
  });
}
