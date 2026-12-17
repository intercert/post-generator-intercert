import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { editItem, toView } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';

type Context = { params: Promise<{ id: string }> };

/**
 * O dono edita um item do cliente ativo: `{ texto?, tipo?, ativo?, guardar? }`. `ativo` liga ou desliga; `guardar: true` aceita
 * uma proposta da agência (liga e passa a ser dele). Item de outra empresa é 404.
 */
export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const item = await editItem(prismaMemoryRepo(), await currentWorkspaceId(), id, await jsonBody(req));
    return NextResponse.json({ item: toView(item) });
  });
}
