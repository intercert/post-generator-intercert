import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { parseCampaignRequest } from '@/lib/campaign/sequence';
import { currentWorkspaceId, handle } from '@/lib/db';
import { orMissing } from '@/lib/saved/missing-table';
import { campaignRepo } from '@/lib/saved/server';

/** As campanhas salvas da empresa. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const campanhas = await orMissing(() => campaignRepo().list(workspaceId), null);
    return NextResponse.json({ campanhas: campanhas ?? [], disponivel: campanhas !== null });
  });
}

/** Abre o registro de uma campanha nova; os resultados são ligados a ele conforme ficam prontos (PATCH). */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    const parsed = parseCampaignRequest(typeof body.pedido === 'string' ? body.pedido : '');
    if (!parsed.ok) throw new ApiError(parsed.error, 400);
    const workspaceId = await currentWorkspaceId();
    const campanha = await orMissing(() => campaignRepo().create(workspaceId, { pedido: parsed.pedido, comPesquisa: body.comPesquisa === true }), null);
    return NextResponse.json({ salvo: campanha !== null, id: campanha?.id });
  });
}
