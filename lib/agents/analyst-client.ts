// Chamadas do navegador às rotas do Analista. A IA demora, então o POST responde 200 na hora e manda espaços até
// terminar: o erro vem no corpo, por isso a leitura passa por `readKeepAliveJson`.
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';
import type { PeriodId } from '@/lib/account-view';
import type { AnalysisResponse } from '@/lib/agents/analyst-types';

export const ANALYST_URL = '/api/agentes/analista';

/** O endereço de leitura da última análise de um período fixo. */
export const analysisUrl = (periodo: PeriodId) => `${ANALYST_URL}?periodo=${periodo}`;

/** O endereço de leitura da análise de uma janela exata (para o relatório). */
export const analysisWindowUrl = (desde: string, ate: string) => `${ANALYST_URL}?desde=${encodeURIComponent(desde)}&ate=${encodeURIComponent(ate)}`;

/** Pede a análise do período (`forcar` ignora a recente e refaz). Erros viram mensagens em português. */
export async function requestAnalysis(periodo: PeriodId, forcar: boolean): Promise<AnalysisResponse> {
  const fallback = 'Não foi possível analisar agora. Tente de novo em instantes.';
  let res: Response;
  try {
    res = await fetch(ANALYST_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ periodo, forcar }) });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  }
  if (!res.ok) throw new Error(await errorFrom(res, fallback));
  return readKeepAliveJson<AnalysisResponse>(res, fallback);
}
