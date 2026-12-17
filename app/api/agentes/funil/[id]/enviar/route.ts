import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { parseFunnelId, parseSendBody, sendFunnelPieces } from '@/lib/agents/funnel-send';
import { sendDeps } from '@/lib/agents/funnel-send-server';

// Manda as peças do Instagram de um funil APROVADO para a agência: cria UM pedido (`planejado`) com um post do Redator e
// uma revisão do Revisor de marca por peça, na ordem do funil, e grava o id do pedido nas peças. Nada roda aqui (a IA custa
// e é o dono quem manda executar em Pedidos) e nada é aprovado nem publicado (AD-8). Peça de apoio nunca vira pedido.
type Context = { params: Promise<{ id: string }> };

/** Corpo opcional: { pecaIds?: string[], etapa?: 'atracao'|'interesse'|'decisao'|'relacionamento' }; vazio envia todas as peças do Instagram ainda não enviadas. */
export async function POST(req: Request, context: Context) {
  return handle(async () => {
    const id = parseFunnelId((await context.params).id);
    // Corpo vazio é válido ("enviar tudo"); texto que não é JSON vira 400 em parseSendBody
    const text = await req.text();
    let raw: unknown;
    if (text.trim()) {
      try {
        raw = JSON.parse(text);
      } catch {
        raw = [];
      }
    }
    const selection = parseSendBody(raw);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await sendFunnelPieces(await sendDeps(), workspaceId, id, selection));
  });
}
