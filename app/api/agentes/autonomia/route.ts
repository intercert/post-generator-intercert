import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { loadAutonomy, parseAutonomyUpdate, saveAutonomy } from '@/lib/agents/autonomy-settings';
import { prismaSettingRepo } from '@/lib/agents/inbox-repo';

/** A autonomia de cada agente (sem linha gravada vale o padrão: "sempre me pergunte") e a regra fixa, que não é opção. */
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json(await loadAutonomy(prismaSettingRepo(), await currentWorkspaceId())));
}

/** `{ agente, autonomia?, ativo? }`: só agentes que já trabalham. Devolve a lista nova. */
export async function PUT(req: Request) {
  return handle(async () => {
    const update = parseAutonomyUpdate(await jsonBody(req));
    return NextResponse.json(await saveAutonomy(prismaSettingRepo(), await currentWorkspaceId(), update));
  });
}
