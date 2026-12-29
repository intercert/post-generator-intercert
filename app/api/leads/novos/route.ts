import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaCaptureRepo } from '@/lib/capture/repo';

/** Quantos contatos do formulário ainda estão em "Novo" (o sino avisa). Só a contagem, sem nome de ninguém. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ total: await (await prismaCaptureRepo()).countNewLeads(workspaceId) });
  });
}
