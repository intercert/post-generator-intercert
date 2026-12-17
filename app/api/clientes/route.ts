import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { createClient, listClients } from '@/lib/clients-server';
import { currentWorkspaceId, handle } from '@/lib/db';

// Clientes da agência (uma empresa cada). Nenhuma resposta traz token nem chave: só se diz se há Instagram conectado.

/** Lista de todos os clientes (ativos e inativos) e qual está ativo neste navegador. */
export async function GET() {
  await connection();
  return handle(async () => {
    const [clients, activeId] = await Promise.all([listClients(), currentWorkspaceId()]);
    return NextResponse.json({ clients, activeId });
  });
}

/** Cria um cliente: nome (obrigatório) e, se quiser, a ficha. */
export async function POST(req: Request) {
  return handle(async () => {
    const client = await createClient(await jsonBody(req));
    return NextResponse.json({ client }, { status: 201 });
  });
}
