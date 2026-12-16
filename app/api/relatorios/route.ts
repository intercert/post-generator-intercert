import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { readReport } from '@/lib/publishing/report-read';

// Relatório mensal, semanal ou de campanha da empresa do pedido, calculado na hora sobre os números já coletados (sem
// chamar a Meta e sem tabela de relatório). Atrás do login (proxy.ts). A resposta traz o nome da conta e os números,
// nunca o token.

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const workspaceId = await currentWorkspaceId();
    const report = await readReport({
      repo: prismaAccountInsightRepo(),
      media: prismaMediaRepo(),
      accounts: prismaAccountRepo(),
      workspaceId,
      tipo: q.get('tipo'),
      inicio: q.get('inicio'),
      fim: q.get('fim')
    });
    return NextResponse.json(report);
  });
}
