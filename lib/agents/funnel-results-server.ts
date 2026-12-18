// A montagem do que a medição e o vínculo do funil usam no servidor: o repositório do funil, as coletas de insights, os
// leads e a consulta dos posts. As rotas chamam isto; os testes trocam tudo por simulados. Tudo por `workspaceId` (INV-3).
import { getPrisma } from '@/lib/prisma';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import type { LinkDeps, PostLinks } from '@/lib/agents/funnel-results-link';
import type { ResultsDeps } from '@/lib/agents/funnel-results';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';
import { prismaInsightRepo } from '@/lib/publishing/insight-repo';

export async function resultsDeps(): Promise<ResultsDeps> {
  return { funnels: lazyFunnelRepo(), insights: prismaInsightRepo(), leads: await prismaLeadRepo() };
}

/** Os posts do calendário e as peças de funil que já apontam para eles. */
export function prismaPostLinks(): PostLinks {
  const prisma = getPrisma();
  return {
    async exists(workspaceId, date, slot) {
      const row = await prisma.post.findFirst({ where: { workspaceId, date, slot }, select: { id: true } });
      return row !== null;
    },
    async linkedTo(workspaceId, date, slot) {
      const row = await prisma.funnelPiece.findFirst({
        where: { workspaceId, postDate: date, postSlot: slot },
        select: { id: true, titulo: true, funnelId: true, funnel: { select: { titulo: true } } }
      });
      return row ? { funnelId: row.funnelId, pieceId: row.id, pieceTitulo: row.titulo, funnelTitulo: row.funnel.titulo } : null;
    }
  };
}

export function linkDeps(): LinkDeps {
  return { funnels: lazyFunnelRepo(), posts: prismaPostLinks() };
}
