import { connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { getSlide } from '@/lib/agents/art-director';
import { artRepo } from '@/lib/agents/art-server';
import { parseOrderId } from '@/lib/agents/orders';

// A imagem de um slide pronto de um carrossel, só da empresa ativa. `?baixar=1` faz o navegador salvar o arquivo.
type Context = { params: Promise<{ id: string; ordem: string }> };

export async function GET(req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const { id, ordem } = await context.params;
    const n = Number(ordem);
    if (!Number.isInteger(n) || n < 1) throw new ApiError('Número de slide inválido.', 400);
    const slide = await getSlide(artRepo(), await currentWorkspaceId(), parseOrderId(id), n);
    const ext = slide.imageType === 'image/jpeg' ? 'jpg' : 'png';
    const download = new URL(req.url).searchParams.has('baixar');
    return new Response(slide.image as Uint8Array<ArrayBuffer>, {
      headers: {
        'Content-Type': slide.imageType,
        'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="carrossel-slide-${n}.${ext}"`,
        'Cache-Control': 'private, no-cache'
      }
    });
  });
}
