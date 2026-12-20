import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { orMissing } from '@/lib/saved/missing-table';
import { artRepo, strategyRepo } from '@/lib/saved/server';
import { ART_LIMITS } from '@/lib/saved/types';

// Artes das camadas da estratégia, guardadas depois de geradas. Nada é publicado.

function integer(value: unknown, min: number, max: number, message: string): number {
  const n = typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError(message, 400);
  return n;
}

function layerOf(req: Request) {
  const params = new URL(req.url).searchParams;
  const estrategiaId = params.get('estrategiaId') ?? '';
  if (!estrategiaId) throw new ApiError('Informe a estratégia.', 400);
  return { estrategiaId, camada: integer(params.get('camada'), 1, ART_LIMITS.camadas, 'Camada inválida.') };
}

/** O tipo pelo começo do arquivo, sem confiar no que o navegador declarou. */
function mimeOf(bytes: Uint8Array): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  return bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : null;
}

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const { estrategiaId, camada } = layerOf(req);
    const ws = await currentWorkspaceId();
    const artes = await orMissing(() => artRepo().list(ws, estrategiaId, camada), []);
    return NextResponse.json({ artes });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError('Envie a arte como formulário (multipart).', 400);
    }
    const text = (key: string, max: number) => {
      const v = form.get(key);
      return typeof v === 'string' ? v.slice(0, max) : '';
    };
    const image = form.get('image');
    if (!(image instanceof File) || image.size === 0) throw new ApiError('Envie a imagem em "image".', 400);
    if (image.size > ART_LIMITS.bytes) throw new ApiError('A imagem é grande demais (máximo 8 MB).', 413);
    const imagem = new Uint8Array(await image.arrayBuffer());
    const mime = mimeOf(imagem);
    if (!mime) throw new ApiError('Envie uma imagem PNG ou JPEG.', 400);

    const art = {
      estrategiaId: text('estrategiaId', 40),
      camada: integer(form.get('camada'), 1, ART_LIMITS.camadas, 'Camada inválida.'),
      versao: integer(form.get('versao'), 0, ART_LIMITS.versoes - 1, 'Versão inválida.'),
      titulo: text('titulo', 255),
      legenda: text('legenda', 5000),
      aviso: text('aviso', 1000),
      fileName: text('fileName', 120).replace(/[^\w.-]/g, '-') || 'arte.png',
      mime,
      imagem
    };
    const ws = await currentWorkspaceId();
    if (!(await strategyRepo().find(ws, art.estrategiaId))) throw new ApiError('Estratégia não encontrada.', 404);
    const id = await orMissing(() => artRepo().save(ws, art, form.get('substituir') === '1'), null);
    return NextResponse.json({ salvo: id !== null, id: id ?? undefined });
  });
}

/** Apaga as artes salvas de uma camada. */
export async function DELETE(req: Request) {
  return handle(async () => {
    const { estrategiaId, camada } = layerOf(req);
    const ws = await currentWorkspaceId();
    await orMissing(() => artRepo().remove(ws, estrategiaId, camada), undefined);
    return NextResponse.json({ ok: true });
  });
}
