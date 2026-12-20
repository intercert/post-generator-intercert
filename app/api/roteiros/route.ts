import { NextResponse, connection } from 'next/server';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { parseVideoBrief } from '@/lib/video/brief';
import { generateVideoScript } from '@/lib/video/generate';
import { loadVideoContext, videoProvider, videoRepo } from '@/lib/video/server';

// Roteiro de vídeo: a IA interpreta o pedido e escreve o roteiro. Nenhum vídeo é gravado nem publicado. A IA demora,
// então o POST responde 200 na hora e manda espaços até terminar (erros vão no corpo, como { error }). O teto de gasto
// é conferido por `completeText` (429 no corpo). Contrato em lib/video/types.ts.
export const maxDuration = 120;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const brief = parseVideoBrief(await jsonBody(req));
      const workspaceId = await currentWorkspaceId();
      const { brand, memoria, ficha } = await loadVideoContext(workspaceId);
      const { script, origem } = await generateVideoScript({ brief, brand, memoria, ficha, complete: completeText, provider: videoProvider(), workspaceId });
      return NextResponse.json({ roteiro: await videoRepo().create(workspaceId, { briefing: brief, script, origem }) });
    })
  );
}

/** Os roteiros mais recentes da empresa. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ roteiros: await videoRepo().list(workspaceId) });
  });
}
