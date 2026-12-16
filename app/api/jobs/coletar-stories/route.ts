import { NextResponse } from 'next/server';
import { handle } from '@/lib/db';
import { checkJobSecret } from '@/lib/jobs-auth';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { metaStoriesProvider } from '@/lib/publishing/instagram-stories';
import { runStoriesJob } from '@/lib/publishing/story-insights';
import { prismaStoryRepo } from '@/lib/publishing/story-repo';

// Até 30 stories por empresa, cada um com duas ou mais chamadas à Meta
export const maxDuration = 300;

// Job chamado pelo agendador do servidor (cron), a cada 3 horas: a Meta só dá os números de um story por 24 horas.
// Fica fora do login (proxy.ts) e se protege pelo JOBS_SECRET. Só lê; não publica nada. Cada empresa usa a própria
// conta (INV-3). A resposta traz só contagens: nada de token, JOBS_SECRET nem dados de story.

export async function POST(req: Request) {
  const auth = checkJobSecret(req);
  if (auth === 'sem-segredo-configurado') {
    return NextResponse.json({ error: 'O segredo dos jobs não está configurado. Defina JOBS_SECRET no servidor e reinicie o app.' }, { status: 503 });
  }
  if (auth === 'recusado') return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });

  // A rodada pode levar minutos: responde na hora e manda espaços até terminar, como os outros jobs
  return withKeepAlive(() =>
    handle(async () => {
      const summary = await runStoriesJob({ repo: prismaStoryRepo(), accounts: prismaAccountRepo(), provider: metaStoriesProvider(), env: process.env });
      return NextResponse.json({ ok: true, ...summary });
    })
  );
}
