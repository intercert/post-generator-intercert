import { randomUUID } from 'node:crypto';
import { NextResponse, connection } from 'next/server';
import { IS_CONFIGURED, parseProvider } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { loadStrategistContext } from '@/lib/agents/strategist-data';
import { listMonth, saveBatch } from '@/lib/agents/suggestion-repo';
import { isBrandConfigured, parseCount, parseMonth, parsePerDay, proposeMonth } from '@/lib/agents/strategist';
import { toView } from '@/lib/agents/suggestions';

// Estrategista: propõe a pauta de um mês. Só SUGERE (AD-8): grava sugestões como "sugerida" e nunca cria post, publica nem
// agenda; o dono aprova cada uma em PATCH /api/agentes/estrategista/[id]. A IA demora, então o POST responde 200 na hora e
// manda espaços até terminar (erros vão no corpo). Nenhuma resposta traz chave de API.
export const maxDuration = 120;

/** Hoje em YYYY-MM-DD no fuso de São Paulo (o servidor pode estar em UTC). */
const todaySaoPaulo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const month = typeof body.mes === 'string' ? body.mes : '';
      if (!parseMonth(month)) throw new ApiError('Escolha o mês no formato AAAA-MM.', 400);
      const count = parseCount(body.quantidade);
      const provider = parseProvider(body.provider, 'claude');

      if (!Object.values(IS_CONFIGURED).some(Boolean)) {
        throw new ApiError('Nenhuma IA de texto está configurada. Adicione uma chave de API no servidor.', 503);
      }

      const workspaceId = await currentWorkspaceId();
      const context = await loadStrategistContext(workspaceId);
      if (!isBrandConfigured(context.brand)) {
        throw new ApiError('Configure a identidade da marca (nome e o que a empresa faz) antes de pedir a pauta do mês.', 409);
      }

      const result = await proposeMonth(
        { ...context, brand: context.brand, month, count, porDia: parsePerDay(body.porDia), today: todaySaoPaulo() },
        { complete: completeText, provider, workspaceId }
      );
      const rows = await saveBatch(workspaceId, randomUUID(), result.proposals);
      return NextResponse.json({ sugestoes: rows.map(toView), descartadas: result.discarded.length, lidos: { posts: context.instagram?.posts.length ?? 0, stories: context.instagram?.stories.length ?? 0 } });
    })
  );
}

/** As sugestões do Estrategista num mês (?mes=YYYY-MM), as da rodada mais nova primeiro. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const month = new URL(req.url).searchParams.get('mes') ?? '';
    if (!parseMonth(month)) throw new ApiError('Escolha o mês no formato AAAA-MM.', 400);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ sugestoes: (await listMonth(workspaceId, month)).map(toView) });
  });
}
