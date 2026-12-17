import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { createOwnerItem, overview, toView } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';

// A memória do cliente ativo: o que a agência sabe dele. Tudo é filtrado pela empresa do pedido. Nenhuma resposta traz chave.
// Regra fixa (AD-8): o que a agência aprende vira PROPOSTA (`ativo: false`) e só o dono a liga.

/** Os itens guardados (ligados e desligados) e as propostas esperando o dono, do cliente ativo. */
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json(await overview(prismaMemoryRepo(), await currentWorkspaceId())));
}

/** O dono acrescenta um item: `{ tipo, texto }`. Nasce ligado, com origem `dono`. */
export async function POST(req: Request) {
  return handle(async () => {
    const item = await createOwnerItem(prismaMemoryRepo(), await currentWorkspaceId(), await jsonBody(req));
    return NextResponse.json({ item: toView(item) }, { status: 201 });
  });
}
