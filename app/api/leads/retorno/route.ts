import { NextResponse, connection } from 'next/server';
import { dayKeySaoPaulo } from '@/lib/ai/budget';
import { currentWorkspaceId, handle } from '@/lib/db';
import { followUpReason } from '@/lib/leads/follow-up';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';

/**
 * Quantos leads esperam retorno (o sino avisa). Só a contagem, sem nome de ninguém. Os contatos novos dos links ficam de
 * fora, porque o sino já os conta em `/api/leads/novos`.
 */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const hoje = dayKeySaoPaulo(new Date());
    const leads = await (await prismaLeadRepo()).listOpen(workspaceId);
    return NextResponse.json({ total: leads.filter((l) => !(l.estagio === 'novo' && l.aceiteEm) && followUpReason(l, hoje)).length });
  });
}
