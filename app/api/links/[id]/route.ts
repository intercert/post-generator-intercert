import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { linkView } from '@/lib/capture/owner';
import { prismaCaptureRepo } from '@/lib/capture/repo';

/** `PATCH /api/links/[id]` com `{ ativo?, naBio? }`. Link não se apaga: os contatos e cliques dele continuam valendo. */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await context.params;
    const body = await jsonBody(req);
    const edit: { ativo?: boolean; naBio?: boolean } = {};
    if (typeof body.ativo === 'boolean') edit.ativo = body.ativo;
    if (typeof body.naBio === 'boolean') edit.naBio = body.naBio;
    if (Object.keys(edit).length === 0) throw new ApiError('Não há nada para alterar.', 400);
    const workspaceId = await currentWorkspaceId();
    const link = /^[\w-]{1,64}$/.test(id) ? await (await prismaCaptureRepo()).update(workspaceId, id, edit) : null;
    if (!link) throw new ApiError('Link não encontrado.', 404);
    return NextResponse.json({ link: linkView(link) });
  });
}
