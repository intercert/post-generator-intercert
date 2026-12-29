import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { activeMemory, memoryBlock } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';
import { completeText } from '@/lib/ai/complete';
import { DEFAULT_BRAND } from '@/lib/brand';
import { loadBusinessText } from '@/lib/business/load';
import { currentWorkspaceId, handle } from '@/lib/db';
import { brandFromRow } from '@/lib/db-mappers';
import { parseSuggestInput, suggestReply } from '@/lib/inbox-social/suggest';
import { withKeepAlive } from '@/lib/keepalive';
import { getPrisma } from '@/lib/prisma';
import { prismaProductRepo } from '@/lib/products/repo';

export const maxDuration = 120;

/** Sugere uma resposta: `{ tipo, autor, texto, contexto }`. Não envia nada. Demora, então os erros vêm no corpo (keep-alive). */
export async function POST(req: Request) {
  const body = await req.text();
  // O cookie da empresa só existe dentro do pedido: é lido antes de a resposta começar a ser enviada
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return withKeepAlive(() =>
      handle(async () => {
        const input = parseSuggestInput(await jsonBody(new Request(req.url, { method: 'POST', body })));
        const [row, ficha, produtos, memories] = await Promise.all([
          getPrisma().brand.findUnique({ where: { workspaceId } }),
          loadBusinessText(workspaceId),
          prismaProductRepo().list(workspaceId),
          prismaMemoryRepo().list(workspaceId)
        ]);
        const facts = { brand: row ? brandFromRow(row) : DEFAULT_BRAND, ficha, produtos, memoria: memoryBlock(activeMemory(memories)) };
        const ask = async (system: string, user: string) => {
          try {
            return (await completeText({ task: 'resposta-social', provider: 'gemini', system, user, maxTokens: 500, workspaceId })).text;
          } catch (error) {
            if (error instanceof ApiError) throw error;
            console.error('IA na caixa do Instagram:', error instanceof Error ? error.name : 'erro desconhecido');
            throw new ApiError('A IA não respondeu. Tente de novo em instantes ou escreva a resposta você mesmo.', 502);
          }
        };
        return NextResponse.json(await suggestReply(input, facts, ask));
      })
    );
  });
}
