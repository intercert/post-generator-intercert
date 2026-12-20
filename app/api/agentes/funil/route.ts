import { NextResponse, connection } from 'next/server';
import { IS_CONFIGURED, parseProvider } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { generateFunnel, parseFunnelBrief, pickFunnelProvider, requestFunnel } from '@/lib/agents/funnel';
import { loadFunnelContext, lazyFunnelRepo, prismaFunnelTaskRepo } from '@/lib/agents/funnel-server';

// Arquiteto de funil: monta o funil de marketing (4 etapas, peças e o que medir). Só PLANEJA (AD-8): grava o funil como
// `rascunho` e UMA tarefa `funil` na caixa de Aprovações; nada é escrito, agendado nem publicado aqui. A IA demora, então
// o POST responde 200 na hora e manda espaços até terminar (erros vão no corpo, como { error }). Sem IA configurada, ou se
// ela falhar ou vier inválida, vale o modelo padrão do objetivo, com um aviso. O teto diário de gasto é conferido por
// `completeText` (429 no corpo). Nenhuma resposta traz chave de API.
export const maxDuration = 120;

/** Corpo: `{ briefing: { objetivo, oferta, tipo?, publico?, duracaoDias?, ritmo?, observacoes? }, provider? }` (o briefing também vale solto no corpo). */
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const brief = parseFunnelBrief(body.briefing ?? body);
      // Sem `provider` vale a IA mais barata configurada; sem nenhuma, o modelo padrão
      const provider = body.provider === undefined || body.provider === null || body.provider === '' ? pickFunnelProvider(IS_CONFIGURED) : parseProvider(body.provider, 'gemini');

      const workspaceId = await currentWorkspaceId();
      const { brand, memoria, ficha } = await loadFunnelContext(workspaceId);
      const generated = await generateFunnel({ brief, brand, ...(memoria ? { memoria } : {}), ...(ficha ? { ficha } : {}), complete: provider ? completeText : undefined, provider, workspaceId });
      const result = await requestFunnel({ repo: lazyFunnelRepo(), tasks: prismaFunnelTaskRepo() }, workspaceId, generated, brief);
      return NextResponse.json({ funil: result.funil, tarefaId: result.tarefaId, avisos: result.avisos });
    })
  );
}

/** Os funis mais recentes da empresa, com o total de peças e quantas já foram enviadas à agência. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ funis: await lazyFunnelRepo().list(workspaceId) });
  });
}
