import { NextResponse } from 'next/server';
import { handle } from '@/lib/db';
import { checkJobSecret } from '@/lib/jobs-auth';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { runAccountDailyJob } from '@/lib/publishing/account-insights';
import { accountInsightsProvider } from '@/lib/publishing/instagram-account-insights';

// Até 30 dias na primeira rodada, cada um com uma ou mais chamadas à Meta
export const maxDuration = 300;

// Job diário chamado pelo agendador do servidor (cron). Fica fora do login (proxy.ts) e se protege pelo JOBS_SECRET.
// Só lê números da conta; não publica nada. Cada empresa usa a própria conta (INV-3). A resposta traz só contagens:
// nada de token, JOBS_SECRET nem números da conta.

export async function POST(req: Request) {
  const auth = checkJobSecret(req);
  if (auth === 'sem-segredo-configurado') {
    return NextResponse.json({ error: 'O segredo dos jobs não está configurado. Defina JOBS_SECRET no servidor e reinicie o app.' }, { status: 503 });
  }
  if (auth === 'recusado') return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });

  return withKeepAlive(() =>
    handle(async () => {
      const summary = await runAccountDailyJob({ repo: prismaAccountInsightRepo(), accounts: prismaAccountRepo(), provider: accountInsightsProvider(), env: process.env });
      return NextResponse.json({ ok: true, ...summary });
    })
  );
}
