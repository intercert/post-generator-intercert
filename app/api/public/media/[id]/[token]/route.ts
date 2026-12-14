import { connection } from 'next/server';
import { handle } from '@/lib/db';
import { verifyMediaToken } from '@/lib/publishing/media-token';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';

// ÚNICA rota sem login (proxy.ts): a Meta busca aqui o JPEG do post. O que protege é a assinatura do endereço, de
// validade curta. Qualquer falha (assinatura errada, vencida, publicação inexistente) responde igual, sem dar pistas.
// Esta rota não registra nada em log: o endereço é um segredo temporário (INV-2).

type Context = { params: Promise<{ id: string; token: string }> };

const NO_STORE = { 'Cache-Control': 'private, no-store' };

const refused = () => new Response('Endereço inválido ou vencido.', { status: 403, headers: { ...NO_STORE, 'Content-Type': 'text/plain; charset=utf-8' } });

export async function GET(_req: Request, context: Context) {
  await connection();
  const { id, token } = await context.params;

  let valid = false;
  try {
    valid = verifyMediaToken(id, token);
  } catch {
    // sem chave configurada: recusa igual, sem revelar a configuração
  }
  if (!valid) return refused();

  return handle(async () => {
    const jpeg = await prismaPublicationRepo().jpegOf(id);
    if (!jpeg) return refused();
    return new Response(Buffer.from(jpeg), { headers: { ...NO_STORE, 'Content-Type': 'image/jpeg', 'Content-Length': String(jpeg.length) } });
  });
}
