import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { applyPatch, parsePatch } from '@/lib/pipeline/patch';
import { pipelineNotFound, pipelineRepo, pipelineView } from '@/lib/pipeline/server';

type Context = { params: Promise<{ id: string }> };

/** Um pipeline completo, com a imagem. De outra empresa (ou que não existe): 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const repo = pipelineRepo();
    const record = await repo.find(workspaceId, (await context.params).id);
    if (!record) throw pipelineNotFound();
    return NextResponse.json({ pipeline: await pipelineView(repo, workspaceId, record, true) });
  });
}

export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const patch = parsePatch(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const repo = pipelineRepo();
    if (patch.publicacaoId && !(await repo.hasPublication(workspaceId, patch.publicacaoId))) {
      throw new ApiError('Publicação não encontrada.', 404);
    }
    const record = await repo.update(workspaceId, (await context.params).id, (current) => applyPatch(current, patch));
    if (!record) throw pipelineNotFound();
    return NextResponse.json({ pipeline: await pipelineView(repo, workspaceId, record, true) });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    if (!(await pipelineRepo().remove(workspaceId, (await context.params).id))) throw pipelineNotFound();
    return NextResponse.json({ ok: true });
  });
}
