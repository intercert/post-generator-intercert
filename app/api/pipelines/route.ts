import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { pipelineFromStrategy } from '@/lib/pipeline/create';
import { viewOf } from '@/lib/pipeline/data';
import { pipelineRepo } from '@/lib/pipeline/server';
import { strategyRepo } from '@/lib/strategy/server';

// Pipelines: uma estratégia salva posta em prática. Nada é gerado, publicado nem aprovado aqui sem o clique do dono.
// Contrato em lib/pipeline/types.ts.

/** Cria o pipeline a partir da estratégia salva da empresa, sem IA. */
export async function POST(req: Request) {
  return handle(async () => {
    const { estrategiaId } = await jsonBody(req);
    if (typeof estrategiaId !== 'string' || !estrategiaId) throw new ApiError('Escolha a estratégia do pipeline.', 400);
    const workspaceId = await currentWorkspaceId();
    const strategy = await strategyRepo().find(workspaceId, estrategiaId);
    if (!strategy) throw new ApiError('Estratégia não encontrada.', 404);
    const record = await pipelineRepo().create(workspaceId, pipelineFromStrategy(strategy));
    return NextResponse.json({ pipeline: viewOf(record, null) });
  });
}

/** Os pipelines mais recentes da empresa, sem a imagem. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const repo = pipelineRepo();
    const records = await repo.list(workspaceId);
    const metrics = await repo.metrics(workspaceId, records.flatMap((r) => (r.publicacaoId ? [r.publicacaoId] : [])));
    return NextResponse.json({ pipelines: records.map((r) => viewOf(r, (r.publicacaoId && metrics.get(r.publicacaoId)) || null)) });
  });
}
