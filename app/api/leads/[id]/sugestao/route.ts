import { NextResponse } from 'next/server';
import { dayKeySaoPaulo } from '@/lib/ai/budget';
import { completeText } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { buildFollowUpPrompt, cleanSuggestion, suggestionWarning } from '@/lib/leads/follow-up';
import { loadFollowUpContext } from '@/lib/leads/follow-up-server';
import { LEAD_NOT_FOUND, leadIdFrom } from '@/lib/leads/lead-id';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';

export const maxDuration = 120;

const AI_FAILED = 'A IA não respondeu. Tente de novo em instantes; se continuar, avise quem cuida do sistema.';

/** Sugere a mensagem de retorno. Nada é gravado nem enviado. A resposta é demorada: os erros vêm no corpo (keep-alive). */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  // O cookie da empresa só existe dentro do pedido: é lido antes de a resposta começar a ser enviada
  return handle(async () => {
    const id = await leadIdFrom(context);
    const workspaceId = await currentWorkspaceId();
    return withKeepAlive(() =>
      handle(async () => {
        const lead = await (await prismaLeadRepo()).find(workspaceId, id);
        if (!lead) throw new ApiError(LEAD_NOT_FOUND, 404);
        const prompt = buildFollowUpPrompt(lead, await loadFollowUpContext(workspaceId, lead), dayKeySaoPaulo(new Date()));
        let text: string;
        try {
          text = (await completeText({ task: 'retorno-lead', provider: 'gemini', ...prompt, maxTokens: 600, workspaceId })).text;
        } catch (error) {
          // O teto de gasto já vem com mensagem própria
          if (error instanceof ApiError) throw error;
          console.error('IA no retorno ao lead:', error instanceof Error ? error.name : 'erro desconhecido');
          throw new ApiError(AI_FAILED, 502);
        }
        const mensagem = cleanSuggestion(text);
        if (!mensagem) throw new ApiError(AI_FAILED, 502);
        return NextResponse.json({ mensagem, aviso: suggestionWarning(mensagem) });
      })
    );
  });
}
