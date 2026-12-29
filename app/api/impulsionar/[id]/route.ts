import { NextResponse } from 'next/server';
import { boostDeps } from '@/lib/boost/server';
import { releaseBoost } from '@/lib/boost/service';
import { handle } from '@/lib/db';

type Context = { params: Promise<{ id: string }> };

/** Solta o registro para permitir outra campanha do mesmo post. Não apaga nem altera nada na Meta. Só com login. */
export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    return NextResponse.json(await releaseBoost(await boostDeps(), id));
  });
}
