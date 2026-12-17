import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { setFunnelStart } from '@/lib/agents/funnel-agenda';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';

type Context = { params: Promise<{ id: string }> };

/**
 * Define o dia em que o funil começa: `{ inicio: 'YYYY-MM-DD' | null }` (nulo limpa). O "dia N" de cada peça conta a partir
 * dele. Data inválida: 400; funil de outra empresa ou que não existe: 404 (INV-3); arquivado: 409. Só grava o início:
 * não cria post, não agenda nem publica (AD-8).
 */
export async function PUT(req: Request, context: Context) {
  return handle(async () => {
    const body = await jsonBody(req);
    if (!('inicio' in body)) throw new ApiError('Informe o dia de início (ou nulo para limpar).', 400);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ funil: await setFunnelStart(lazyFunnelRepo(), workspaceId, (await context.params).id, body.inicio) });
  });
}
