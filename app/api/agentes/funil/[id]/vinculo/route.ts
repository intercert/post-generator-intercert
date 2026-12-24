import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { linkPiece } from '@/lib/agents/funnel-results-link';
import { linkDeps } from '@/lib/agents/funnel-results-server';

// Liga uma peça do Instagram ao post do calendário que nasceu dela (`{ pecaId, date, slot }`) ou desliga
// (`{ pecaId, desligar: true }`). Só grava o vínculo: não publica, não agenda nem escreve nada (AD-8). O post precisa existir
// nesta empresa e só pode estar ligado a uma peça (409). Peça de outro funil ou de outra empresa: 404 (INV-3).
type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: Context) {
  return handle(async () => {
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ peca: await linkPiece(linkDeps(), workspaceId, (await context.params).id, body) });
  });
}
