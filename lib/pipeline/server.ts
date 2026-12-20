// O que as rotas de pipeline usam no servidor (os testes das rotas simulam este módulo).
import { ApiError } from '@/lib/api-error';
import { viewOf, type PipelineRecord } from '@/lib/pipeline/data';
import { prismaPipelineRepo, type PipelineRepo } from '@/lib/pipeline/repo';
import type { PipelineView } from '@/lib/pipeline/types';

export const pipelineRepo = (): PipelineRepo => prismaPipelineRepo();

export const pipelineNotFound = () => new ApiError('Pipeline não encontrado.', 404);

/** A tela de um pipeline, com os números da publicação escolhida. */
export async function pipelineView(repo: PipelineRepo, workspaceId: string, record: PipelineRecord, withImage = false): Promise<PipelineView> {
  const id = record.publicacaoId;
  const metricas = id ? ((await repo.metrics(workspaceId, [id])).get(id) ?? null) : null;
  return viewOf(record, metricas, withImage);
}
