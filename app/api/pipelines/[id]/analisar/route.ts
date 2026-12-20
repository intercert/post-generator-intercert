import { NextResponse } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { analyzePipeline } from '@/lib/pipeline/analysis';
import { pipelineNotFound, pipelineRepo, pipelineView } from '@/lib/pipeline/server';
import { loadStrategyContext, strategyProvider, strategyRepo } from '@/lib/strategy/server';

// Análise do pipeline. A IA demora, então responde 200 na hora e manda espaços até terminar (erros vão no corpo, como
// { error }). O teto de gasto é conferido por `completeText`. Só preenche `analise`: nada do pipeline muda sozinho.
export const maxDuration = 120;

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  return withKeepAlive(() =>
    handle(async () => {
      const { id } = await context.params;
      const workspaceId = await currentWorkspaceId();
      const repo = pipelineRepo();
      const record = await repo.find(workspaceId, id);
      if (!record) throw pipelineNotFound();

      const { publicacaoId, data } = record;
      const metricas = publicacaoId ? ((await repo.metrics(workspaceId, [publicacaoId])).get(publicacaoId) ?? null) : null;
      const strategy = record.estrategiaId ? await strategyRepo().find(workspaceId, record.estrategiaId) : null;
      const { brand } = await loadStrategyContext(workspaceId);
      const analise = await analyzePipeline({
        titulo: record.titulo,
        brief: strategy?.briefing ?? { intencao: record.titulo },
        data,
        metricas,
        brand,
        complete: completeText,
        provider: strategyProvider(),
        workspaceId
      });

      // Grava só a análise, sobre o estado de agora: o dono pode ter editado enquanto a IA respondia
      const saved = await repo.update(workspaceId, id, (current) => {
        if (current.publicacaoId !== publicacaoId) throw new ApiError('A publicação mudou durante a análise. Analise de novo.', 409);
        const field = analise.sugestao?.campo;
        const stale = field !== undefined && current.data.postagem[field] !== data.postagem[field];
        return { ...current, data: { ...current.data, analise: stale ? { ...analise, sugestao: null } : analise } };
      });
      if (!saved) throw pipelineNotFound();
      return NextResponse.json({ pipeline: await pipelineView(repo, workspaceId, saved) });
    })
  );
}
