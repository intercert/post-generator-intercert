import { NextResponse } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { trafficRepo } from '@/lib/saved/server';
import { readRates } from '@/lib/saved/traffic-repo';
import { parseTrafficBrief } from '@/lib/traffic/brief';
import { generateTrafficPlan } from '@/lib/traffic/generate';
import { loadTrafficContext, trafficProvider } from '@/lib/traffic/server';

// Plano de tráfego pago: nada é anunciado; o plano fica salvo para reabrir (app/api/trafego/salvos). A IA demora, então o
// POST responde 200 na hora e manda espaços até terminar (erros vão no corpo, como { error }). O teto de gasto é
// conferido por `completeText`.
export const maxDuration = 120;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const brief = parseTrafficBrief(body);
      const workspaceId = await currentWorkspaceId();
      const { brand, memoria, ficha } = await loadTrafficContext(workspaceId);
      const data = await generateTrafficPlan({ brief, brand, memoria, ficha, complete: completeText, provider: trafficProvider(), workspaceId });
      // O plano já foi pago: falha ao salvar (tabela ausente, banco fora) não pode perdê-lo
      let id: string | undefined;
      try {
        id = (await trafficRepo().create(workspaceId, { brief, data, taxas: readRates(body.taxas) })).id;
      } catch (error) {
        console.error('Plano de tráfego não salvo:', error);
      }
      return NextResponse.json({ ...data, id });
    })
  );
}
