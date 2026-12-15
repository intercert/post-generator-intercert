import { NextResponse } from 'next/server';
import { handle } from '@/lib/db';
import { checkJobSecret } from '@/lib/jobs-auth';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaInsightRepo } from '@/lib/publishing/insight-repo';
import { metaProvider } from '@/lib/publishing/instagram-meta';
import { runInsightsJob } from '@/lib/publishing/insights';

// Até 40 posts por rodada, cada um com uma ou mais chamadas à Meta
export const maxDuration = 300;

// Job chamado pelo agendador do servidor (cron), a cada 6 horas. Fica fora do login (proxy.ts) e se protege pelo
// JOBS_SECRET. Só lê números; não publica nem aprova nada. Cada post usa a conta e a empresa da própria publicação
// (INV-3). A resposta traz só contagens: nada de token, JOBS_SECRET nem dados de post.

export async function POST(req: Request) {
  const auth = checkJobSecret(req);
  if (auth === 'sem-segredo-configurado') {
    return NextResponse.json({ error: 'O segredo dos jobs não está configurado. Defina JOBS_SECRET no servidor e reinicie o app.' }, { status: 503 });
  }
  if (auth === 'recusado') return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });

  // A rodada pode levar minutos: responde na hora e manda espaços até terminar, como os outros jobs
  return withKeepAlive(() =>
    handle(async () => {
      const summary = await runInsightsJob({ repo: prismaInsightRepo(), accounts: prismaAccountRepo(), provider: metaProvider(), env: process.env });
      return NextResponse.json({ ok: true, ...summary });
    })
  );
}
