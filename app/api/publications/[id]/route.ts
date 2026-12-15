import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';
import { cancelSchedule } from '@/lib/publishing/schedule';

type Context = { params: Promise<{ id: string }> };

/** Cancela um agendamento: a publicação volta a `aprovada` e o job não a publica. Só com login (proxy.ts). */
export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ publication: await cancelSchedule(prismaPublicationRepo(), workspaceId, id) });
  });
}
