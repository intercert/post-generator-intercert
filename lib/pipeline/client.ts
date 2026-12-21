// Chamadas às rotas /api/pipelines (contrato em lib/pipeline/types.ts).
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { PipelinePatch, PipelineView } from '@/lib/pipeline/types';
import type { InsightPostView } from '@/lib/publishing/insights-view';

const base = '/api/pipelines';
const url = (id: string) => `${base}/${encodeURIComponent(id)}`;
type One = { pipeline: PipelineView };

export const listPipelines = () => apiJson<{ pipelines: PipelineView[] }>(base, { cache: 'no-store' }).then((r) => r.pipelines);
export const getPipeline = (id: string) => apiJson<One>(url(id), { cache: 'no-store' }).then((r) => r.pipeline);
export const createPipeline = (estrategiaId: string) => apiJson<One>(base, jsonRequest('POST', { estrategiaId })).then((r) => r.pipeline);
export const updatePipeline = (id: string, patch: PipelinePatch) => apiJson<One>(url(id), jsonRequest('PATCH', patch)).then((r) => r.pipeline);
export const deletePipeline = (id: string) => apiJson<{ ok: true }>(url(id), { method: 'DELETE' }).then(() => undefined);
export const listPublications = () => apiJson<{ posts: InsightPostView[] }>('/api/insights', { cache: 'no-store' }).then((r) => r.posts);

export async function analyzePipeline(id: string): Promise<PipelineView> {
  const fallback = 'Não foi possível analisar o pipeline.';
  let res: Response;
  try {
    res = await fetch(`${url(id)}/analisar`, { method: 'POST' });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  }
  if (!res.ok) throw new Error(await errorFrom(res, fallback));
  try {
    return (await readKeepAliveJson<One>(res, fallback)).pipeline;
  } catch (error) {
    // Corpo cortado no meio (o proxy fechou a conexão depois do 200)
    if (error instanceof SyntaxError) throw new Error('O servidor demorou demais para responder. Abra o pipeline de novo em instantes.');
    throw error;
  }
}
