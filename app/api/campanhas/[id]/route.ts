import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { campaignRepo, researchRepo, strategyRepo, videoRepo } from '@/lib/saved/server';
import { CAMPAIGN_LINKS, type CampaignLinks } from '@/lib/saved/types';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Campanha não encontrada.', 404);

/** A campanha com os resultados de cada etapa; o que foi excluído (ou nunca ficou pronto) vem null. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const ws = await currentWorkspaceId();
    const campanha = await campaignRepo().find(ws, (await context.params).id);
    if (!campanha) throw notFound();
    const [pesquisa, estrategia, roteiro] = await Promise.all([
      campanha.pesquisaId ? researchRepo().find(ws, campanha.pesquisaId) : null,
      campanha.estrategiaId ? strategyRepo().find(ws, campanha.estrategiaId) : null,
      campanha.roteiroId ? videoRepo().find(ws, campanha.roteiroId) : null
    ]);
    return NextResponse.json({ campanha, pesquisa, estrategia, roteiro });
  });
}

export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const body = await jsonBody(req);
    const links: CampaignLinks = {};
    for (const key of CAMPAIGN_LINKS) {
      const value = body[key];
      if (typeof value === 'string' && value && value.length <= 40) links[key] = value;
    }
    if (Object.keys(links).length === 0) throw new ApiError('Envie o resultado a ligar à campanha.', 400);
    const ws = await currentWorkspaceId();
    if (!(await campaignRepo().link(ws, (await context.params).id, links))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}

/** Exclui só o resumo da campanha: pesquisa, estratégia e roteiro continuam nas próprias telas. */
export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const ws = await currentWorkspaceId();
    if (!(await campaignRepo().remove(ws, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
