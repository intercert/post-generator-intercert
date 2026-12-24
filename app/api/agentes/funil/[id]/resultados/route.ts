import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getFunnelResults } from '@/lib/agents/funnel-results';
import { resultsDeps } from '@/lib/agents/funnel-results-server';
import { parseFunnelId } from '@/lib/agents/funnel-send';

// A medição de um funil: por etapa e no total, as peças planejadas, escritas, ligadas e publicadas, os números da última
// coleta de insights de cada post ligado (só o que a Meta devolveu; o resto é "Sem dado") e os leads por estágio. Só lê
// (AD-8). Funil de outra empresa, ou que não existe: 404 (INV-3). Não traz token, ID da mídia nem imagem.
type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const id = parseFunnelId((await context.params).id);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ resultados: await getFunnelResults(await resultsDeps(), workspaceId, id) });
  });
}
