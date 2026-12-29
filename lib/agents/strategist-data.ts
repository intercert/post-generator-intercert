// O que o Estrategista lê do banco da empresa para montar a pauta (servidor): a marca, o calendário, os temas dos últimos
// posts e o desempenho dos posts reais. Só leitura.
import { brandFromRow, entryFromRow } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import { instagramHistory } from '@/lib/agents/instagram-history';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { mediaProvider } from '@/lib/publishing/instagram-media';
import { metaStoriesProvider } from '@/lib/publishing/instagram-stories';
import { listMedia, runMediaJob } from '@/lib/publishing/media-insights';
import { listStories, runStoriesJob } from '@/lib/publishing/story-insights';
import { prismaStoryRepo } from '@/lib/publishing/story-repo';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { loadResults, salesLines } from '@/lib/capture/results';
import { RECENT_THEMES_IN_PROMPT, topPerformers, type StrategistInput } from '@/lib/agents/strategist';

export type StrategistContext = Omit<StrategistInput, 'month' | 'count' | 'today' | 'brand'> & { brand: StrategistInput['brand'] | null };

/** A leitura na Meta não pode segurar a pauta: passou disto, vale o que já está guardado. */
const REFRESH_LIMIT_MS = 30_000;

/** Lê o Instagram agora (posts e stories no ar). Qualquer falha é engolida: a pauta sai com o que houver. */
async function refreshInstagram(workspaceId: string): Promise<void> {
  const common = { accounts: prismaAccountRepo(), env: process.env, workspaceId };
  const jobs = Promise.allSettled([
    (async () => runMediaJob({ ...common, repo: prismaMediaRepo(), provider: mediaProvider() }))(),
    (async () => runStoriesJob({ ...common, repo: prismaStoryRepo(), provider: metaStoriesProvider() }))()
  ]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([jobs, new Promise<void>((resolve) => (timer = setTimeout(resolve, REFRESH_LIMIT_MS)))]);
  clearTimeout(timer);
}

export async function loadStrategistContext(workspaceId: string): Promise<StrategistContext> {
  await refreshInstagram(workspaceId).catch(() => undefined);
  const prisma = getPrisma();
  const [brandRow, entryRows, postRows] = await Promise.all([
    prisma.brand.findUnique({ where: { workspaceId } }),
    prisma.calendarEntry.findMany({ where: { workspaceId }, orderBy: [{ date: 'asc' }, { slot: 'asc' }] }),
    // Só o título: a linha do post carrega a arte inteira, que o Estrategista não precisa
    prisma.post.findMany({ where: { workspaceId }, select: { titulo: true }, orderBy: { updatedAt: 'desc' }, take: RECENT_THEMES_IN_PROMPT })
  ]);

  // Sem dados de desempenho (conta não conectada, coleta nunca rodou) a pauta sai igual, só sem o "o que funcionou"
  const media = await listMedia(prismaMediaRepo(), workspaceId).catch(() => []);
  const stories = await (async () => listStories(prismaStoryRepo(), workspaceId))().catch(() => []);
  // A memória do cliente (só o que o dono deixou ligado); vazia, a pauta é pedida como antes
  const memoria = await loadMemoryBlock(workspaceId);

  // Sem link rastreado (ou se a leitura falhar) a pauta é pedida sem o bloco de vendas
  const vendas = await (async () => salesLines(await loadResults(await prismaCaptureRepo(), workspaceId)))().catch(() => []);

  return {
    brand: brandRow ? brandFromRow(brandRow) : null,
    entries: entryRows.map(entryFromRow).filter((e) => e !== null),
    recentThemes: postRows.map((p) => p.titulo.replace(/\*\*/g, '')),
    topPosts: topPerformers(media),
    instagram: instagramHistory(media, stories),
    ...(vendas.length ? { vendas } : {}),
    ...(memoria ? { memoria } : {})
  };
}
