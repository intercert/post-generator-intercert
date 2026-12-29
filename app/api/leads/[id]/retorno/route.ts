import { NextResponse } from 'next/server';
import { dayKeySaoPaulo } from '@/lib/ai/budget';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { clearsNextAction } from '@/lib/leads/follow-up';
import { LEAD_NOT_FOUND, leadIdFrom } from '@/lib/leads/lead-id';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';

/** O dono marcou o retorno como feito. Não envia nada e não muda o estágio. */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const id = await leadIdFrom(context);
    const workspaceId = await currentWorkspaceId();
    const repo = await prismaLeadRepo();
    const current = await repo.find(workspaceId, id);
    if (!current) throw new ApiError(LEAD_NOT_FOUND, 404);
    const at = new Date();
    const lead = await repo.markFollowUp(workspaceId, id, { at, clearNextAction: clearsNextAction(current, dayKeySaoPaulo(at)) });
    if (!lead) throw new ApiError(LEAD_NOT_FOUND, 404);
    return NextResponse.json({ lead });
  });
}
