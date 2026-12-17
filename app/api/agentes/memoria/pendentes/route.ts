import { NextResponse, connection } from 'next/server';
import { handle } from '@/lib/db';
import { pendingByWorkspace } from '@/lib/agents/memory-repo';
import { getPrisma } from '@/lib/prisma';

// Quantas propostas de memória esperam o dono em cada cliente (o cartão do cliente mostra o número). Só contagens: nenhum
// texto da memória de um cliente sai por aqui.
export async function GET() {
  await connection();
  return handle(async () => {
    const ids = (await getPrisma().workspace.findMany({ select: { id: true } })).map((w) => w.id);
    return NextResponse.json({ pendentes: await pendingByWorkspace(ids) });
  });
}
