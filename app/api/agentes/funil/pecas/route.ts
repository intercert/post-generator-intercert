import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getPieceWork, parsePieceIds } from '@/lib/agents/funnel-art';
import { prismaFunnelArtRepo } from '@/lib/agents/funnel-art-repo';

// O andamento das peças do funil na agência: ?ids=peca1,peca2 devolve { pecas } com o texto do Redator e o parecer do
// Revisor de cada uma. Só leitura (AD-8): enviar, executar, aprovar e gerar a arte usam as rotas que já existem.
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const ids = parsePieceIds(new URL(req.url).searchParams.get('ids'));
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ pecas: await getPieceWork(prismaFunnelArtRepo(), workspaceId, ids) });
  });
}
