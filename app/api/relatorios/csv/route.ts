import { connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { readReport } from '@/lib/publishing/report-read';
import { reportFileName, reportToCsv } from '@/lib/reports';

// O mesmo relatório de /api/relatorios em CSV (ponto e vírgula, BOM UTF-8), para abrir no Excel. Atrás do login.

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
    return new Response(reportToCsv(report), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${reportFileName(report.tipo, report.periodo)}"`,
        'Cache-Control': 'no-store'
      }
    });
  });
}
