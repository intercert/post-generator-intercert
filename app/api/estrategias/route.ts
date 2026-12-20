import { NextResponse, connection } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { parseStrategyBrief } from '@/lib/strategy/brief';
import { generateStrategy } from '@/lib/strategy/generate';
import { loadStrategyContext, strategyProvider, strategyRepo } from '@/lib/strategy/server';

// Criador de estratégia comercial: monta um funil de vendas em camadas. Só PLANEJA: nada é enviado, anunciado ou
// publicado. A IA demora, então o POST responde 200 na hora e manda espaços até terminar (erros vão no corpo, como
// { error }). O teto de gasto é conferido por `completeText` (429 no corpo). Contrato em lib/strategy/types.ts.
export const maxDuration = 120;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const brief = parseStrategyBrief(await jsonBody(req));
      const workspaceId = await currentWorkspaceId();
      const { brand, memoria, ficha } = await loadStrategyContext(workspaceId);
      const { plan, origem } = await generateStrategy({ brief, brand, memoria, ficha, complete: completeText, provider: strategyProvider(), workspaceId });
      return NextResponse.json({ estrategia: await strategyRepo().create(workspaceId, { briefing: brief, plan, origem }) });
    })
  );
}

/** As estratégias mais recentes da empresa. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ estrategias: await strategyRepo().list(workspaceId) });
  });
}
