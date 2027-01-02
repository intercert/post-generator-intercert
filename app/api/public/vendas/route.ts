import { ApiError } from '@/lib/api-error';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { checkSignature, receiveSale } from '@/lib/capture/sales';

// PÚBLICA (proxy.ts): o site avisa que uma venda aconteceu. Quem protege é a assinatura com SITE_WEBHOOK_SECRET.
export async function POST(req: Request) {
  try {
    const text = await req.text();
    if (text.length > 4000) throw new ApiError('Pedido grande demais.', 413);
    checkSignature(process.env.SITE_WEBHOOK_SECRET, req.headers.get('x-intercert-timestamp'), req.headers.get('x-intercert-assinatura'), text);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiError('Envie um JSON.', 400);
    }
    await receiveSale(await prismaCaptureRepo(), body);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    console.error('Erro ao receber venda:', error instanceof Error ? error.name : 'desconhecido');
    return Response.json({ error: 'Não foi possível registrar agora. Envie de novo.' }, { status: 500 });
  }
}
