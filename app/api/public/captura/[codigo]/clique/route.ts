import { openPublicLink } from '@/lib/capture/public';
import { captureGuard, publicRoute } from '@/lib/capture/http';
import { prismaCaptureRepo } from '@/lib/capture/repo';

// PÚBLICA (sem login, `proxy.ts`): a página `/c/<código>` chama ao abrir. Conta o clique e devolve o que mostrar. É um
// POST feito pela página para que robôs de prévia de link (que não rodam o script) não contem como clique.

export async function POST(req: Request, context: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await context.params;
  return publicRoute(req, codigo, 'ver', async () => openPublicLink({ repo: await prismaCaptureRepo() }, codigo, captureGuard().countsClick(req.headers, codigo)));
}
