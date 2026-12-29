import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { newCode, parseLinkInput } from '@/lib/capture/capture';
import { captureBaseUrl, linkView } from '@/lib/capture/owner';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { assertFunnelLink } from '@/lib/leads/lead-links';

// Os links rastreados da empresa (atrás do login). Só o dono cria; nada é enviado a ninguém.

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const links = await (await prismaCaptureRepo()).list(workspaceId);
    return NextResponse.json({ links: links.map(linkView), baseUrl: captureBaseUrl() });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const input = parseLinkInput(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const repo = await prismaCaptureRepo();
    if (input.destino === 'whatsapp' && !(await repo.config(workspaceId, newCode)).whatsapp) {
      throw new ApiError('Salve o número de WhatsApp antes de criar um link direto.', 400);
    }
    await assertFunnelLink((ws, id) => lazyFunnelRepo().find(ws, id), workspaceId, input.funnelId, input.pieceId);
    return NextResponse.json({ link: linkView(await repo.create(workspaceId, newCode(), input)) }, { status: 201 });
  });
}
