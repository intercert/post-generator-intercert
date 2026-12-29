import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { parseLeadInput, summarizeLeads } from '@/lib/leads/lead';
import { isCode, leadOriginOf } from '@/lib/capture/capture';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { assertFunnelLink } from '@/lib/leads/lead-links';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';
import { isLeadStage } from '@/lib/leads/lead-types';

// Leads (CRM leve): a ficha de quem entrou em contato. Só o dono cadastra e move (AD-8): nenhum agente fala com lead nem muda
// estágio, e não há integração com a Meta nem mensagem automática. Tudo por empresa (INV-3). Sem IA, sem rede.

/**
 * `GET /api/leads?estagio=&funil=` → `{ leads, resumo }`. O filtro de funil vale para a lista e para o resumo; o de estágio
 * só para a lista (o resumo conta todos os estágios do funil, senão a taxa de fechamento nunca teria o que comparar).
 */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const estagio = params.get('estagio');
    const funil = params.get('funil')?.trim() || undefined;
    if (estagio && !isLeadStage(estagio)) throw new ApiError('O estágio pedido não existe.', 400);
    if (funil && funil.length > 64) throw new ApiError('O funil pedido é inválido.', 400);

    const workspaceId = await currentWorkspaceId();
    const todos = await (await prismaLeadRepo()).list(workspaceId, funil ? { funnelId: funil } : undefined);
    return NextResponse.json({ leads: estagio ? todos.filter((l) => l.estagio === estagio) : todos, resumo: summarizeLeads(todos) });
  });
}

/** `POST /api/leads` com `{ lead }` (ou os campos soltos) → `{ lead }`. Só o nome é obrigatório; o lead nasce no estágio "novo". */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    const input = parseLeadInput(body.lead ?? body);
    const workspaceId = await currentWorkspaceId();
    // Quem chamou no WhatsApp citando o código do link: a origem vem do link
    if (input.linkCodigo) {
      const link = isCode(input.linkCodigo) ? await (await prismaCaptureRepo()).findByCode(input.linkCodigo) : null;
      if (!link || link.workspaceId !== workspaceId) throw new ApiError('Não há link com esse código nesta empresa.', 400);
      input.linkId = link.id;
      input.origem = leadOriginOf(link.origem);
      input.funnelId = link.funnelId ?? undefined;
      input.pieceId = link.pieceId ?? undefined;
    }
    await assertFunnelLink((ws, id) => lazyFunnelRepo().find(ws, id), workspaceId, input.funnelId, input.pieceId);
    const lead = await (await prismaLeadRepo()).create(workspaceId, input);
    return NextResponse.json({ lead }, { status: 201 });
  });
}
