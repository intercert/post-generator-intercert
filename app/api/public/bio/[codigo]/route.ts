import { connection } from 'next/server';
import { publicRoute } from '@/lib/capture/http';
import { openBio } from '@/lib/capture/public';
import { prismaCaptureRepo } from '@/lib/capture/repo';

// PÚBLICA (sem login, `proxy.ts`): os links ativos da página da bio de UMA empresa, achada pelo código sorteado.

export async function GET(req: Request, context: { params: Promise<{ codigo: string }> }) {
  await connection();
  const { codigo } = await context.params;
  return publicRoute(req, codigo, 'ver', async () => openBio({ repo: await prismaCaptureRepo() }, codigo));
}
