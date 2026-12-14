// O que muda de um post para o outro: enquadramento da foto e memória dos posts recentes.
import { currentWorkspaceId } from '@/lib/db';
import { type RecentPost } from '@/lib/generate/types';
import { getPrisma } from '@/lib/prisma';

// Enquadramentos da foto, sorteados a cada post para a marca não repetir sempre a mesma cena
export const FRAMINGS = [
  'close-up detail shot with shallow depth of field',
  'wide environmental shot that shows the whole place',
  'over-the-shoulder view of a person using a screen',
  'top-down flat lay of objects related to the theme',
  'candid medium shot of two people talking',
  'low-angle shot of a person looking forward with confidence',
  'symbolic still life of objects related to the theme',
  'side profile of a person next to a window with natural light',
  'hands-only close-up interacting with a device or documents',
  'lifestyle moment tied to the occasion, not necessarily at work'
] as const;

export async function loadRecentPosts(): Promise<RecentPost[]> {
  try {
    const workspaceId = await currentWorkspaceId();
    const rows = await getPrisma().post.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: 'desc' },
      take: 6,
      select: { layout: true, titulo: true, imagePrompt: true }
    });
    return rows.map((r) => ({ layout: r.layout, titulo: r.titulo, cena: r.imagePrompt.slice(0, 140) }));
  } catch {
    // Sem banco, o post sai igual, só sem a memória dos anteriores
    return [];
  }
}
