import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaInsightRepo } from '@/lib/publishing/insight-repo';
import { metaProvider } from '@/lib/publishing/instagram-meta';
import { MANUAL_MAX, runInsightsJob } from '@/lib/publishing/insights';

// Cada post pode levar vários segundos na Meta
export const maxDuration = 120;

// "Atualizar insights": coleta agora os posts da empresa do pedido, sem esperar o job. Usa o mesmo núcleo do job, só
// para esta empresa (INV-3), ignorando a cadência de 6 horas mas pulando quem foi tentado há menos de 1 minuto. Atrás
// do login (proxy.ts). Responde 200 na hora e manda espaços até terminar; erros vão no corpo.

export async function POST() {
  return withKeepAlive(() =>
    handle(async () => {
      const workspaceId = await currentWorkspaceId();
      const summary = await runInsightsJob({
        repo: prismaInsightRepo(),
        accounts: prismaAccountRepo(),
        provider: metaProvider(),
        env: process.env,
        workspaceId,
        force: true,
        max: MANUAL_MAX
      });
      return NextResponse.json({ ok: true, ...summary });
    })
  );
}
