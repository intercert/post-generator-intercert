// O repositório do Analista sobre o Prisma (servidor): cada análise é uma `AgentTask` (agent "analista", kind "analise").
// Nasce `aprovada` porque só informa (`needsApproval(_, 'analise')` é sempre falso). TODA consulta filtra por
// `workspaceId`. O `output` nunca guarda chave nem token: só fatos, textos e o nome da IA usada.
import type { Prisma } from '@/generated/prisma/client';
import { getPrisma } from '@/lib/prisma';
import { needsApproval } from '@/lib/agents/autonomy';
import { ANALYST_AGENT, ANALYSIS_KIND, readAnalysisOutput, type AnalysisOutput } from '@/lib/agents/analyst-types';
import type { AnalystRepo, StoredAnalysis } from '@/lib/agents/analyst';

export function analysisTitle(output: Pick<AnalysisOutput, 'periodo'>): string {
  return `Análise dos últimos ${output.periodo.dias} dias`;
}

export function prismaAnalystRepo(): AnalystRepo {
  const prisma = getPrisma();
  return {
    async recent(workspaceId, take) {
      const rows = await prisma.agentTask.findMany({
        where: { workspaceId, agent: ANALYST_AGENT, kind: ANALYSIS_KIND },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take
      });
      return rows.flatMap((row): StoredAnalysis[] => {
        const output = readAnalysisOutput(row.output);
        return output ? [{ id: row.id, createdAt: row.createdAt, output }] : [];
      });
    },
    async save(workspaceId, output) {
      const estado = needsApproval(null, 'analise') ? 'aguardando_aprovacao' : 'aprovada';
      const row = await prisma.agentTask.create({
        data: {
          workspaceId,
          agent: ANALYST_AGENT,
          kind: ANALYSIS_KIND,
          titulo: analysisTitle(output),
          input: { periodo: output.periodo.id, desde: output.periodo.desde, ate: output.periodo.ate },
          output: output as unknown as Prisma.InputJsonValue,
          estado
        }
      });
      return { id: row.id, createdAt: row.createdAt, output };
    }
  };
}
