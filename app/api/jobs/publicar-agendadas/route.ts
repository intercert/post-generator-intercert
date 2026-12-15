import { NextResponse } from 'next/server';
import { checkJobSecret } from '@/lib/jobs-auth';
import { handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { metaProvider } from '@/lib/publishing/instagram-meta';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';
import { runScheduledJob } from '@/lib/publishing/schedule';

// Cada rodada espera a Meta por até um minuto por post
export const maxDuration = 300;

// Job chamado pelo agendador do servidor (cron), a cada 5 minutos. Fica fora do login (proxy.ts) e se protege pelo
// JOBS_SECRET. Só publica o que uma pessoa já aprovou e agendou; nunca aprova nada (INV-1). Cada publicação usa a
// empresa da própria linha (INV-3). A resposta traz só contagens: nada de token, JOBS_SECRET nem endereço assinado.

export async function POST(req: Request) {
  const auth = checkJobSecret(req);
  if (auth === 'sem-segredo-configurado') {
    return NextResponse.json({ error: 'O segredo dos jobs não está configurado. Defina JOBS_SECRET no servidor e reinicie o app.' }, { status: 503 });
  }
  if (auth === 'recusado') return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });

  // A rodada pode levar minutos: responde na hora e manda espaços até terminar, como a geração de posts
  return withKeepAlive(() =>
    handle(async () => {
      const summary = await runScheduledJob({ repo: prismaPublicationRepo(), accounts: prismaAccountRepo(), provider: metaProvider(), env: process.env });
      return NextResponse.json({ ok: true, ...summary });
    })
  );
}
