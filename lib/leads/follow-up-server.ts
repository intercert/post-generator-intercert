// O que a sugestão de retorno lê do banco, sempre filtrado pela empresa. O preço do produto não é lido.
import { activeMemory, memoryBlock } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { DEFAULT_BRAND } from '@/lib/brand';
import { brandFromRow } from '@/lib/db-mappers';
import type { FollowUpContext } from '@/lib/leads/follow-up';
import type { LeadView } from '@/lib/leads/lead-types';
import { getPrisma } from '@/lib/prisma';

export async function loadFollowUpContext(workspaceId: string, lead: LeadView): Promise<FollowUpContext> {
  const prisma = getPrisma();
  const [brandRow, funnel, product, link, memories] = await Promise.all([
    prisma.brand.findUnique({ where: { workspaceId }, select: { profile: true } }),
    lead.funnelId ? lazyFunnelRepo().find(workspaceId, lead.funnelId) : null,
    lead.funnelId ? prisma.product.findFirst({ where: { workspaceId, funnelId: lead.funnelId }, select: { nome: true, descricao: true, publico: true, regras: true } }) : null,
    lead.linkId ? prisma.trackedLink.findFirst({ where: { workspaceId, id: lead.linkId }, select: { titulo: true } }) : null,
    // Sem a memória (ou se a leitura falhar) a sugestão sai do mesmo jeito
    prismaMemoryRepo().list(workspaceId).catch(() => [])
  ]);
  const brand = brandRow ? brandFromRow({ profile: brandRow.profile, logo: '', logoClara: '' }) : DEFAULT_BRAND;
  const { nome, segmento, conhecimento, tomDeVoz, evitar } = brand;
  return {
    marca: { nome, segmento, conhecimento, tomDeVoz, evitar },
    produto: product,
    funil: funnel ? { titulo: funnel.titulo, peca: funnel.pecas.find((p) => p.id === lead.pieceId)?.titulo ?? null } : null,
    link: link?.titulo ?? null,
    memoria: memoryBlock(activeMemory(memories))
  };
}
