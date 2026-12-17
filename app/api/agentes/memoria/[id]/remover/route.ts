import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { removeItem } from '@/lib/agents/memory';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';

type Context = { params: Promise<{ id: string }> };

/**
 * Remove um item da memória do cliente ativo (também "Descartar" uma proposta). Apaga SÓ a linha da memória, nunca posts,
 * tarefas nem o cliente. Item de outra empresa é 404.
 */
export async function POST(_req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    await removeItem(prismaMemoryRepo(), await currentWorkspaceId(), id);
    return NextResponse.json({ ok: true });
  });
}
