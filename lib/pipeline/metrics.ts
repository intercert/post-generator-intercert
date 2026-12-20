// Números do Instagram de um pipeline: a última coleta com sucesso da publicação escolhida. O que a Meta não devolveu
// continua nulo (nunca zero).
import type { PipelineMetrics } from '@/lib/pipeline/types';

export interface InsightRow {
  publicationId: string;
  collectedAt: Date;
  ok: boolean;
  reach: number | null;
  saved: number | null;
  likes: number | null;
  comments: number | null;
}

/** Por publicação, a coleta `ok` mais recente. Publicação sem coleta boa não entra no mapa. */
export function latestMetrics(rows: readonly InsightRow[]): Map<string, PipelineMetrics> {
  const latest = new Map<string, InsightRow>();
  for (const row of rows) {
    const current = latest.get(row.publicationId);
    if (row.ok && (!current || row.collectedAt > current.collectedAt)) latest.set(row.publicationId, row);
  }
  return new Map(
    [...latest].map(([id, r]) => [id, { alcance: r.reach, salvamentos: r.saved, curtidas: r.likes, comentarios: r.comments, coletadoEm: r.collectedAt.toISOString() }])
  );
}
