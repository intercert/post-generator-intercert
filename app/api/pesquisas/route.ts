import { NextResponse, connection } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { generateResearch } from '@/lib/research/generate';
import { parseResearchRequest } from '@/lib/research/request';
import { loadResearchContext, researchProvider, researchRepo, researchSearch } from '@/lib/research/server';

// Pesquisa de mercado: busca na web e monta um relatório com fontes. Só lê: nada é publicado. Demora, então o POST
// responde 200 na hora e manda espaços até terminar (erros vão no corpo, como { error }). O teto de gasto é conferido
// antes da busca e do texto (429 no corpo). Contrato em lib/research/types.ts.
export const maxDuration = 300;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const pedido = parseResearchRequest(await jsonBody(req));
      const workspaceId = await currentWorkspaceId();
      const { brand, ficha } = await loadResearchContext(workspaceId);
      const report = await generateResearch({ request: pedido, brand, ficha, provider: researchProvider(), search: researchSearch, complete: completeText, workspaceId });
      return NextResponse.json({ pesquisa: await researchRepo().create(workspaceId, { pedido, report }) });
    })
  );
}

/** As pesquisas mais recentes da empresa. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ pesquisas: await researchRepo().list(workspaceId) });
  });
}
