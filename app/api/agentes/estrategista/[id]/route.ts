import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaSuggestionRepo } from '@/lib/agents/suggestion-repo';
import { decideSuggestion, parseDecision } from '@/lib/agents/suggestions';

type Context = { params: Promise<{ id: string }> };

/**
 * O dono decide uma sugestão: `{ acao: 'aprovar' | 'recusar', edicao?: { tema, formato, objetivo, date } }`. Aprovar cria só
 * a entrada de rascunho no calendário (status "pendente"); nunca cria post, publica nem agenda (AD-8). Dia sem vaga: 409.
 */
export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const decision = parseDecision(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const sugestao = await decideSuggestion(prismaSuggestionRepo(), workspaceId, id, decision);
    return NextResponse.json({ sugestao });
  });
}
