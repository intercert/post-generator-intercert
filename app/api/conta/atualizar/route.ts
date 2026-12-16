import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { runAccountDailyJob, runAudienceJob } from '@/lib/publishing/account-insights';
import { accountInsightsProvider } from '@/lib/publishing/instagram-account-insights';

// A primeira coleta pode levar 30 dias de chamadas à Meta
export const maxDuration = 300;

// "Atualizar agora": coleta os números da conta da empresa do pedido sem esperar o job (E09-REQ-16). Usa o mesmo núcleo
// do job, só para esta empresa (INV-3). Atrás do login (proxy.ts). Responde 200 na hora e manda espaços até terminar;
// erros vão no corpo. A resposta traz só contagens, nunca o token.

export async function POST() {
  return withKeepAlive(() =>
    handle(async () => {
      const workspaceId = await currentWorkspaceId();
      const base = { repo: prismaAccountInsightRepo(), accounts: prismaAccountRepo(), provider: accountInsightsProvider(), env: process.env, workspaceId, force: true };
      const conta = await runAccountDailyJob(base);
      // O público só é lido de novo se a última leitura tem mais de 24 horas
      const publico = await runAudienceJob(base);
      return NextResponse.json({ ok: true, conta, publico });
    })
  );
}
