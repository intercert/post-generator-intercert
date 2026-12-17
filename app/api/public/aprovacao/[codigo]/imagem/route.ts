import { connection } from 'next/server';
import { linkImage } from '@/lib/agents/client-approval';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { PUBLIC_HEADERS, guarded, publicError } from '@/lib/agents/client-approval-http';

// PÚBLICA (sem login): a arte do post do link, e só ela, enquanto o link vale. Nada de lista, de outro dia nem de outro item.

type Context = { params: Promise<{ codigo: string }> };

export async function GET(req: Request, context: Context) {
  await connection();
  const { codigo } = await context.params;
  try {
    const image = await guarded(req.headers, codigo, 'ver', () => linkImage(approvalDeps(), codigo));
    return new Response(Buffer.from(image.bytes), {
      headers: {
        ...PUBLIC_HEADERS,
        'Content-Type': image.type,
        'Content-Length': String(image.bytes.byteLength),
        'Content-Disposition': 'inline',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      }
    });
  } catch (error) {
    return publicError(error);
  }
}
