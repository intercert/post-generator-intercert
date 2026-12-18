import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { parseLeadEdit, reconcileLinks } from '@/lib/leads/lead';
import { assertFunnelLink } from '@/lib/leads/lead-links';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Lead não encontrado.';

/** O id da rota: texto curto e sem estranhezas; o resto é 404 (nunca chega ao banco). */
async function leadId(context: Context): Promise<string> {
  const { id } = await context.params;
  if (!id || id.length > 64 || !/^[\w-]+$/.test(id)) throw new ApiError(NOT_FOUND, 404);
  return id;
}

/**
 * `PATCH /api/leads/[id]` com os campos que mudam (`estagio`, `notas`, `proximaAcao`, `proximaData`...; `null` limpa um
 * campo opcional) → `{ lead }`. Lead de outra empresa ou que não existe: 404 (INV-3). Mover de estágio é só do dono (AD-8).
 */
export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const id = await leadId(context);
    const parsed = parseLeadEdit(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const repo = await prismaLeadRepo();
    const current = await repo.find(workspaceId, id);
    if (!current) throw new ApiError(NOT_FOUND, 404);
    const edit = reconcileLinks(current, parsed);
    // Só confere o vínculo quando a edição mexe nele (o funil e a peça finais, com o que já estava gravado)
    if (edit.funnelId !== undefined || edit.pieceId !== undefined) {
      const funnelId = edit.funnelId !== undefined ? edit.funnelId : current.funnelId;
      const pieceId = edit.pieceId !== undefined ? edit.pieceId : current.pieceId;
      await assertFunnelLink((ws, fid) => lazyFunnelRepo().find(ws, fid), workspaceId, funnelId, pieceId);
    }
    const lead = await repo.update(workspaceId, id, edit);
    if (!lead) throw new ApiError(NOT_FOUND, 404);
    return NextResponse.json({ lead });
  });
}

/** `DELETE /api/leads/[id]` → `{ ok: true }`; de outra empresa ou inexistente: 404. */
export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const id = await leadId(context);
    const workspaceId = await currentWorkspaceId();
    if (!(await (await prismaLeadRepo()).remove(workspaceId, id))) throw new ApiError(NOT_FOUND, 404);
    return NextResponse.json({ ok: true });
  });
}
