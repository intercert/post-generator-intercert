import { publicRoute, readBody } from '@/lib/capture/http';
import { submitForm } from '@/lib/capture/public';
import { prismaCaptureRepo } from '@/lib/capture/repo';

// PÚBLICA (sem login, `proxy.ts`): recebe o formulário de `/c/<código>` e cria o lead na empresa do link. Só cria: não lê
// nem devolve dado nenhum, e nada é enviado a ninguém.

export async function POST(req: Request, context: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await context.params;
  return publicRoute(req, codigo, 'envio', async () => {
    await submitForm({ repo: await prismaCaptureRepo() }, codigo, await readBody(req));
    return { ok: true };
  });
}
