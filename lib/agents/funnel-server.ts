// O que o Arquiteto de funil usa do banco (servidor): o repositório do funil (preguiçoso, para a decisão da caixa montar
// as dependências sem esperar), a criação da tarefa `funil` e a marca/memória da empresa. Tudo por `workspaceId` (INV-3).
// Nada daqui devolve chave de API.
import type { Prisma } from '@/generated/prisma/client';
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { DEFAULT_BRAND, type Brand } from '@/lib/brand';
import { loadBusinessText } from '@/lib/business/load';
import { brandFromRow } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import { needsApproval } from '@/lib/agents/autonomy';
import { prismaFunnelRepo, type FunnelRepo } from '@/lib/agents/funnel-repo';
import { FUNNEL_AGENT, FUNNEL_KIND } from '@/lib/agents/funnel-task';
import { pickFunnelProvider, type FunnelTaskRepo } from '@/lib/agents/funnel';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import type { ProviderId } from '@/lib/ai-clients';

/** O repositório do funil sobre o Prisma, montado na primeira chamada (a interface é síncrona; o `prismaFunnelRepo` não). */
export function lazyFunnelRepo(): FunnelRepo {
  let repo: Promise<FunnelRepo> | null = null;
  const get = () => (repo ??= prismaFunnelRepo());
  return {
    list: async (ws) => (await get()).list(ws),
    find: async (ws, id) => (await get()).find(ws, id),
    create: async (ws, data) => (await get()).create(ws, data),
    updateMeta: async (ws, id, patch) => (await get()).updateMeta(ws, id, patch),
    editPieces: async (ws, id, edits) => (await get()).editPieces(ws, id, edits),
    setStart: async (ws, id, inicio) => (await get()).setStart(ws, id, inicio),
    linkPost: async (ws, funnelId, pieceId, post) => (await get()).linkPost(ws, funnelId, pieceId, post),
    markSent: async (ws, funnelId, pieceIds, requestId) => (await get()).markSent(ws, funnelId, pieceIds, requestId),
    setPieceTexto: async (ws, funnelId, pieceId, texto) => (await get()).setPieceTexto(ws, funnelId, pieceId, texto)
  };
}

/** Cria a tarefa `funil` do Arquiteto na caixa de Aprovações. */
export function prismaFunnelTaskRepo(): FunnelTaskRepo {
  return {
    async create(workspaceId, data) {
      const row = await getPrisma().agentTask.create({
        data: {
          workspaceId,
          agent: FUNNEL_AGENT,
          kind: FUNNEL_KIND,
          titulo: data.titulo.slice(0, 200),
          input: data.input as Prisma.InputJsonValue,
          output: data.output as Prisma.InputJsonValue,
          estado: needsApproval(null, FUNNEL_KIND) ? 'aguardando_aprovacao' : 'aprovada'
        },
        select: { id: true }
      });
      return { id: row.id };
    }
  };
}

/** A marca da empresa (a padrão, se ela ainda não salvou uma) e o bloco da memória do cliente (vazio se não houver; nunca lança). `ficha` é o texto da Ficha do negócio, também vazio se não houver. */
export async function loadFunnelContext(workspaceId: string): Promise<{ brand: Brand; memoria: string; ficha: string }> {
  const row = await getPrisma().brand.findUnique({ where: { workspaceId } });
  return { brand: row ? brandFromRow(row) : DEFAULT_BRAND, memoria: await loadMemoryBlock(workspaceId), ficha: await loadBusinessText(workspaceId) };
}

/** A IA de texto a usar (a mais barata configurada); nula quando nenhuma está (então vale o modelo padrão). */
export const funnelProvider = (): ProviderId | null => pickFunnelProvider(IS_CONFIGURED);
