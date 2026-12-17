import { NextResponse } from 'next/server';
import { parseProvider } from '@/lib/ai-clients';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { writeFunnelPieceText } from '@/lib/agents/funnel-copy';
import { parseFunnelId, parsePieceId } from '@/lib/agents/funnel-send';
import { copyDeps, hasTextAi } from '@/lib/agents/funnel-send-server';

// Escreve o texto de uma peça de APOIO do funil (isca digital, mensagem ou página de captura) com a IA e grava na peça.
// É um rascunho para o dono: nada é publicado nem enviado a ninguém (AD-8). Peça do Instagram não passa por aqui (vira post
// pelo pedido à agência: 422). A IA demora, então responde 200 na hora e manda espaços até terminar (erros vão no corpo,
// como { error }). O teto diário de gasto vale (429). Nenhuma resposta traz chave, prompt nem mensagem de provedor.
export const maxDuration = 120;

type Context = { params: Promise<{ id: string; pecaId: string }> };

/** Corpo opcional: { provider? }. Devolve { peca }. */
export async function POST(req: Request, context: Context) {
  return withKeepAlive(() =>
    handle(async () => {
      const params = await context.params;
      const funnelId = parseFunnelId(params.id);
      const pieceId = parsePieceId(params.pecaId);
      const body = await req.json().catch(() => ({}) as unknown);
      const options = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
      const provider = parseProvider(options.provider, 'claude');
      if (!hasTextAi()) throw new ApiError('Nenhuma IA de texto está configurada. Adicione uma chave de API no servidor.', 503);
      const workspaceId = await currentWorkspaceId();
      const peca = await writeFunnelPieceText(await copyDeps(provider), workspaceId, funnelId, pieceId);
      return NextResponse.json({ peca });
    })
  );
}
