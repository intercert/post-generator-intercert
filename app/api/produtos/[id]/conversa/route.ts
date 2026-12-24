import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { completeText } from '@/lib/ai/complete';
import { activeMemory, memoryBlock } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { askAgent } from '@/lib/products/chat';
import { prismaProductRepo } from '@/lib/products/repo';

export const maxDuration = 180;

type Context = { params: Promise<{ id: string }> };

/** Pergunta a um agente: `{ agente, texto }`. A resposta é demorada, então os erros vêm no corpo (keep-alive). */
export async function POST(req: Request, context: Context) {
  const { id } = await context.params;
  const body = await req.text();
  // O cookie da empresa só existe dentro do pedido: é lido antes de a resposta começar a ser enviada
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return withKeepAlive(() =>
      handle(async () => {
        const memory = memoryBlock(activeMemory(await prismaMemoryRepo().list(workspaceId)));
        const ask = async (system: string, user: string) => {
          try {
            return (await completeText({ task: 'conversa-produto', provider: 'gemini', system, user, maxTokens: 2500, workspaceId })).text;
          } catch (error) {
            // O teto diário já vem com mensagem própria; o resto (sem chave, IA fora do ar) vira um aviso claro
            if (error instanceof ApiError) throw error;
            console.error('IA na conversa do produto:', error instanceof Error ? error.message : 'erro desconhecido');
            throw new ApiError('A IA não respondeu. Confira a chave do Gemini e tente de novo em instantes.', 502);
          }
        };
        const mensagens = await askAgent({ repo: prismaProductRepo(), ask, memory }, workspaceId, id, await jsonBody(new Request(req.url, { method: 'POST', body })));
        return NextResponse.json({ mensagens });
      })
    );
  });
}
