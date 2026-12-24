import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { isValidDate, todayISO } from '@/lib/calendar';
import { currentWorkspaceId, handle } from '@/lib/db';
import { isMonthKey, loadAgenda } from '@/lib/agents/funnel-agenda';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';

/**
 * A agenda do funil num mês: `?mes=YYYY-MM[&hoje=YYYY-MM-DD]` → `{ itens, semInicio }`. Só funis aprovados da empresa atual
 * (INV-3): cada peça cai em `início + (dia − 1)`; os aprovados sem início vêm em `semInicio`. Só LÊ (AD-8): não cria post,
 * não agenda nem publica. `hoje` é o dia do dono (o navegador manda o dele); sem ele vale o do servidor.
 */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const mes = params.get('mes');
    if (!isMonthKey(mes)) throw new ApiError('Informe o mês no formato AAAA-MM.', 400);
    const hojeParam = params.get('hoje');
    if (hojeParam !== null && !isValidDate(hojeParam)) throw new ApiError('O dia de hoje deve estar no formato AAAA-MM-DD.', 400);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await loadAgenda(lazyFunnelRepo(), workspaceId, mes, hojeParam ?? todayISO()));
  });
}
