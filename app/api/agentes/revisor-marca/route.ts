import { NextResponse } from 'next/server';
import { parseProvider } from '@/lib/ai-clients';
import { parseReviewPost, reviewBrand } from '@/lib/agents/brand-reviewer';
import { ApiError, jsonBody } from '@/lib/api-error';
import { normalizeBrand } from '@/lib/brand';
import { currentWorkspaceId, handle } from '@/lib/db';
import { brandFromRow } from '@/lib/db-mappers';
import { withKeepAlive } from '@/lib/keepalive';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import { getPrisma } from '@/lib/prisma';

// A IA leva alguns segundos; o resto da rota é rápido
export const maxDuration = 60;

// Agente Revisor de marca: confere o texto de um post contra a identidade da empresa e devolve um parecer. Só sugere
// (AD-8): não grava nada, não bloqueia e não publica. A rota fica atrás do login (proxy.ts). A resposta traz só o parecer
// (nunca chave de API). Responde 200 na hora e manda espaços até terminar; erros vão no corpo, como { error }.
//
// Corpo: o post como a tela o tem ({ titulo, legenda, subtitulo?, eyebrow?, itens?, cta?, hashtags?, formato? }), direto
// ou dentro de "post", e "provider" opcional (a IA preferida; sem ela vale a mais barata configurada).
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const source = typeof body.post === 'object' && body.post !== null ? body.post : body;
      let post;
      try {
        post = parseReviewPost({ ...(source as Record<string, unknown>), formato: (source as Record<string, unknown>).formato ?? body.formato });
      } catch (error) {
        throw new ApiError(error instanceof Error ? error.message : 'Post inválido.', 400);
      }
      const provider = body.provider === undefined || body.provider === null || body.provider === '' ? null : parseProvider(body.provider, 'gemini');

      // A identidade é a da empresa do pedido; sem uma salva, vale a enviada ou a padrão
      const workspaceId = await currentWorkspaceId();
      const row = await getPrisma().brand.findUnique({ where: { workspaceId } });
      const brand = row ? brandFromRow(row) : normalizeBrand(body.brand);

      // A memória do cliente (só o que o dono deixou ligado): o Revisor avisa se o texto contraria algo a evitar
      const memoria = await loadMemoryBlock(workspaceId);
      const review = await reviewBrand({ brand, post, provider, workspaceId, brandConfigured: row !== null, ...(memoria ? { memoria } : {}) });
      return NextResponse.json({ review });
    })
  );
}
