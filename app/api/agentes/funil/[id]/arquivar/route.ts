import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { archiveFunnel } from '@/lib/agents/funnel';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { prismaTaskRepo } from '@/lib/agents/inbox-repo';

type Context = { params: Promise<{ id: string }> };

/** Arquiva o funil (não apaga). Se a tarefa dele ainda espera na caixa de Aprovações, ela é recusada com uma nota. Arquivar de novo não muda nada. */
export async function POST(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ funil: await archiveFunnel({ repo: lazyFunnelRepo(), tasks: prismaTaskRepo() }, workspaceId, (await context.params).id) });
  });
}
