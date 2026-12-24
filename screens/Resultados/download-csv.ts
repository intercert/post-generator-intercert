import { errorFrom } from '@/lib/api-client';
import { reportFileName, reportQuery, type ReportType } from '@/lib/reports';

/** Baixa o CSV do relatório pela rota do painel. Lança Error com a mensagem em português se a rota recusar. */
export async function downloadReportCsv(tipo: ReportType, inicio: string, fim: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/relatorios/csv?${reportQuery(tipo, inicio, fim)}`, { cache: 'no-store' });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  }
  if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível gerar o CSV.'));
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = reportFileName(tipo, { inicio, fim, dias: 0 });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
