// O que o Estrategista lê do banco da empresa para montar a pauta (servidor): a marca, o calendário, os temas dos últimos
// posts e o desempenho dos posts reais. Só leitura.
import { brandFromRow, entryFromRow } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import { listMedia } from '@/lib/publishing/media-insights';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import { RECENT_THEMES_IN_PROMPT, topPerformers, type StrategistInput } from '@/lib/agents/strategist';

export type StrategistContext = Omit<StrategistInput, 'month' | 'count' | 'today' | 'brand'> & { brand: StrategistInput['brand'] | null };

export async function loadStrategistContext(workspaceId: string): Promise<StrategistContext> {
  const prisma = getPrisma();
  const [brandRow, entryRows, postRows] = await Promise.all([
    prisma.brand.findUnique({ where: { workspaceId } }),
    prisma.calendarEntry.findMany({ where: { workspaceId }, orderBy: [{ date: 'asc' }, { slot: 'asc' }] }),
    // Só o título: a linha do post carrega a arte inteira, que o Estrategista não precisa
    prisma.post.findMany({ where: { workspaceId }, select: { titulo: true }, orderBy: { updatedAt: 'desc' }, take: RECENT_THEMES_IN_PROMPT })
  ]);

  // Sem dados de desempenho (conta não conectada, coleta nunca rodou) a pauta sai igual, só sem o "o que funcionou"
  const media = await listMedia(prismaMediaRepo(), workspaceId).catch(() => []);
  // A memória do cliente (só o que o dono deixou ligado); vazia, a pauta é pedida como antes
  const memoria = await loadMemoryBlock(workspaceId);

  return {
    brand: brandRow ? brandFromRow(brandRow) : null,
    entries: entryRows.map(entryFromRow).filter((e) => e !== null),
    recentThemes: postRows.map((p) => p.titulo.replace(/\*\*/g, '')),
    topPosts: topPerformers(media),
    ...(memoria ? { memoria } : {})
  };
}
