import { NextResponse } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { parseTrafficBrief } from '@/lib/traffic/brief';
import { generateTrafficPlan } from '@/lib/traffic/generate';
import { loadTrafficContext, trafficProvider } from '@/lib/traffic/server';

// Plano de tráfego pago: nada é anunciado nem salvo. A IA demora, então o POST responde 200 na hora e manda espaços até
// terminar (erros vão no corpo, como { error }). O teto de gasto é conferido por `completeText`.
export const maxDuration = 120;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const brief = parseTrafficBrief(await jsonBody(req));
      const workspaceId = await currentWorkspaceId();
      const { brand, memoria, ficha } = await loadTrafficContext(workspaceId);
      return NextResponse.json(await generateTrafficPlan({ brief, brand, memoria, ficha, complete: completeText, provider: trafficProvider(), workspaceId }));
    })
  );
}
