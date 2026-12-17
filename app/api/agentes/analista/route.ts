import { NextResponse, connection } from 'next/server';
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { ApiError, jsonBody } from '@/lib/api-error';
import { isPeriodId } from '@/lib/account-view';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { saoPauloDay } from '@/lib/publishing/account-insights';
import { pickProvider, readLatest, runAnalyst } from '@/lib/agents/analyst';
import { loadAnalystFacts } from '@/lib/agents/analyst-server';
import { prismaAnalystRepo } from '@/lib/agents/analyst-repo';
import { isRealDay } from '@/lib/reports';

// Analista: lê os números já coletados da conta, compara o período com o anterior e explica em português simples, com
// ações sugeridas. Só INFORMA e SUGERE (AD-8): não cria pedido, não publica, não agenda. Cada análise vira uma tarefa
// `analise` (já aprovada, pois só informa). A IA custa: uma análise do mesmo período feita há menos de 6 horas é
// reaproveitada, e `forcar` pede uma nova. A IA demora, então o POST responde 200 na hora e manda espaços até terminar
// (erros vão no corpo). Nenhuma resposta traz chave de API nem token; nenhuma chamada à Meta é feita aqui.
export const maxDuration = 120;

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      if (!isPeriodId(body.periodo)) throw new ApiError('Período inválido. Use 7d, 30d ou 90d.', 400);
      const period = body.periodo;
      const workspaceId = await currentWorkspaceId();
      const result = await runAnalyst(
        { workspaceId, period, forcar: body.forcar === true, loadFacts: () => loadAnalystFacts(workspaceId, period) },
        { repo: prismaAnalystRepo(), complete: completeText, provider: pickProvider(IS_CONFIGURED) }
      );
      return NextResponse.json(result);
    })
  );
}

/** A última análise (?periodo=7d|30d|90d, ou a janela exata ?desde=&ate=), sem chamar a IA. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const periodo = params.get('periodo');
    const desde = params.get('desde');
    const ate = params.get('ate');
    if (periodo !== null && !isPeriodId(periodo)) throw new ApiError('Período inválido. Use 7d, 30d ou 90d.', 400);
    if ((desde === null) !== (ate === null) || (desde !== null && (!isRealDay(desde) || !isRealDay(ate)))) throw new ApiError('Informe desde e ate como datas AAAA-MM-DD.', 400);
    if (periodo === null && desde === null) throw new ApiError('Informe o período (7d, 30d ou 90d).', 400);
    const workspaceId = await currentWorkspaceId();
    const query = { ...(periodo !== null && isPeriodId(periodo) ? { periodo } : {}), ...(desde !== null && ate !== null ? { desde, ate } : {}) };
    return NextResponse.json(await readLatest(prismaAnalystRepo(), workspaceId, query, saoPauloDay(new Date())));
  });
}
