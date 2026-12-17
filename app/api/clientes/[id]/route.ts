import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { getClient, updateClient } from '@/lib/clients-server';
import { handle } from '@/lib/db';

type Context = { params: Promise<{ id: string }> };

// Ficha de um cliente. Não há DELETE: os dados de um cliente nunca são apagados; para deixar de atender, desative.

export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => NextResponse.json({ client: await getClient((await context.params).id) }));
}

export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    return NextResponse.json({ client: await updateClient(id, await jsonBody(req)) });
  });
}
