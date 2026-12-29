import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { loadResults } from '@/lib/capture/results';

/** Cliques, contatos, vendas e valor por publicação da empresa atual, somados desde a criação de cada link. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ linhas: await loadResults(await prismaCaptureRepo(), workspaceId) });
  });
}
