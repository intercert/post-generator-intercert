import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { isValidDate, parseSlot } from '@/lib/calendar';
import { currentWorkspaceId, handle, slotOf } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { metaProvider } from '@/lib/publishing/instagram-meta';
import { pngToJpeg } from '@/lib/publishing/jpeg';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';
import { approveAndPublish } from '@/lib/publishing/publish';
import { schedulePost } from '@/lib/publishing/schedule';

// Esperar a Meta processar a imagem pode levar um minuto; o resto da rota é rápido
export const maxDuration = 120;

// Publicações no Instagram. A rota fica atrás do login (proxy.ts): só uma pessoa logada aprova (INV-1, E02-REQ-10).
// Nenhuma resposta traz o token, o JPEG nem o endereço assinado.

/**
 * Aprova o post do dia e o publica agora; com `agendarPara` (ISO 8601) só o agenda, e o job publica na hora.
 * Responde 200 na hora e manda espaços até terminar (erros vão no corpo).
 */
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const date = typeof body.date === 'string' ? body.date : '';
      if (!isValidDate(date)) throw new ApiError('Data inválida.', 400);
      const slot = parseSlot(typeof body.slot === 'number' || typeof body.slot === 'string' ? String(body.slot) : '1');
      if (!slot) throw new ApiError('Posição inválida do post no dia.', 400);

      // O que a tela mostrava ao aprovar; se o post do dia for do outro tipo, o fluxo recusa
      const story = typeof body.story === 'boolean' ? body.story : undefined;

      const workspaceId = await currentWorkspaceId();
      if (body.agendarPara !== undefined) {
        const publication = await schedulePost({
          repo: prismaPublicationRepo(),
          accounts: prismaAccountRepo(),
          workspaceId,
          date,
          slot,
          agendarPara: body.agendarPara,
          story,
          env: process.env,
          toJpeg: pngToJpeg
        });
        return NextResponse.json({ publication });
      }
      const publication = await approveAndPublish({
        repo: prismaPublicationRepo(),
        accounts: prismaAccountRepo(),
        provider: metaProvider(),
        workspaceId,
        date,
        slot,
        story,
        env: process.env,
        toJpeg: pngToJpeg
      });
      return NextResponse.json({ publication });
    })
  );
}

/** A última publicação do post do dia (?date=YYYY-MM-DD&slot=1), ou null. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const date = new URL(req.url).searchParams.get('date') ?? '';
    if (!isValidDate(date)) throw new ApiError('Data inválida.', 400);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ publication: await prismaPublicationRepo().latestOfDay(workspaceId, date, slotOf(req)) });
  });
}
