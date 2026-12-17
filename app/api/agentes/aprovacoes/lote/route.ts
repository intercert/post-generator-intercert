import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { decideBatch, parseBatch } from '@/lib/agents/decide';
import { decideDeps } from '@/lib/agents/inbox-repo';
import { prismaMemoryRepo } from '@/lib/agents/memory-repo';

/**
 * Decide vários itens do mesmo tipo de uma vez: `{ acao, ids, confirmar: true, motivo? }`. Sem `confirmar: true` ou com tipos
 * misturados, nada muda (400). Não existe "aprovar tudo": o dono escolhe os itens. Cada item tem o seu resultado (já decidido
 * e dia cheio dão 409 só para aquele item).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const request = parseBatch(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const resultados = await decideBatch({ ...decideDeps(), memory: prismaMemoryRepo() }, workspaceId, request);
    return NextResponse.json({ resultados, decididos: resultados.filter((r) => r.ok).length, falhas: resultados.filter((r) => !r.ok).length });
  });
}
