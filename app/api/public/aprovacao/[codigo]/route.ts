import { connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { lookup, openLink, respond } from '@/lib/agents/client-approval';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { guarded, jsonPublic, publicError } from '@/lib/agents/client-approval-http';

// PÚBLICA (sem login, `proxy.ts`): o cliente vê o post e responde pelo link. O que protege é o código (256 bits), que o banco
// só guarda como hash; link inexistente, cancelado ou vencido responde igual (404). A resposta é só informação: aprovar e
// publicar continua com o dono (AD-8). Nada aqui entra em log com o código.

type Context = { params: Promise<{ codigo: string }> };

/** O tamanho máximo do corpo da resposta (o comentário tem 1000 caracteres; sobra para o JSON e acentos). */
const BODY_MAX = 8_000;

export async function GET(req: Request, context: Context) {
  await connection();
  const { codigo } = await context.params;
  try {
    const view = await guarded(req.headers, codigo, 'ver', () => lookup(approvalDeps(), codigo));
    return jsonPublic(view);
  } catch (error) {
    return publicError(error);
  }
}

export async function POST(req: Request, context: Context) {
  await connection();
  const { codigo } = await context.params;
  try {
    const out = await guarded(req.headers, codigo, 'resposta', async () => {
      // O link é conferido antes do corpo: quem não tem um código válido não ganha nem a mensagem de "corpo inválido"
      const deps = approvalDeps();
      await openLink(deps, codigo);
      const text = await req.text();
      if (text.length > BODY_MAX) throw new ApiError('Resposta grande demais.', 413);
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        throw new ApiError('Resposta inválida.', 400);
      }
      if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new ApiError('Resposta inválida.', 400);
      const { decisao, nome, comentario } = body as Record<string, unknown>;
      return respond(deps, { codigo, decisao, nome, comentario });
    });
    return jsonPublic({ ok: true, decisao: out.decisao });
  } catch (error) {
    return publicError(error);
  }
}
