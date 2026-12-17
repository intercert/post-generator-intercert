import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { aprovar, recusar } from '@/lib/agents/decide';
import { decideDeps } from '@/lib/agents/inbox-repo';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';

type Context = { params: Promise<{ id: string }> };

/**
 * O dono decide um item da caixa: `{ acao: 'aprovar' | 'recusar', motivo?, edicao? }`. O id leva a origem (`tarefa:…` ou
 * `sugestao:…`). Aprovar nunca publica por conta própria (AD-8): uma tarefa só muda de estado (o plano do Gerente de publicação, ao ser aprovado, usa o fluxo de agendar existente); uma sugestão do Estrategista vira
 * o rascunho no calendário, pela mesma regra de `PATCH /api/agentes/estrategista/[id]`. Já decidido ou dia cheio: 409.
 */
export async function POST(req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    // A memória do cliente: recusar com motivo propõe uma lição (nunca ativa; o dono decide na ficha do cliente)
    const deps = { ...decideDeps(), memory: prismaMemoryRepo() };
    if (body.acao === 'aprovar') return NextResponse.json({ resultado: await aprovar(deps, workspaceId, decodeURIComponent(id), body.edicao) });
    if (body.acao === 'recusar') return NextResponse.json({ resultado: await recusar(deps, workspaceId, decodeURIComponent(id), body.motivo) });
    throw new ApiError('Ação inválida. Use "aprovar" ou "recusar".', 400);
  });
}
