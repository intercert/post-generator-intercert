import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { generateArt, getArt, getCarousels } from '@/lib/agents/art-director';
import { artCost, artDeps, artRepo, hasImageAi } from '@/lib/agents/art-server';
import { parseOrderId } from '@/lib/agents/orders';

// O Diretor de arte. POST gera a arte de um post JÁ APROVADO (tarefa `post` de Pedidos): cria a imagem pela identidade
// visual da empresa, salva o post no calendário como rascunho e entrega uma tarefa `arte` para o dono aprovar. Nunca
// publica, agenda nem aprova (AD-8). A imagem NÃO vai no JSON: o `Post` guarda o blob e a tela a pede por
// `/api/posts/AAAA-MM-DD/image?slot=N`. A imagem demora, então a resposta sai na hora e manda espaços até terminar
// (erros vão no corpo, como { error }).
export const maxDuration = 300;

/** Id de tarefa vindo da URL ou do corpo: só confere o formato para não consultar o banco à toa. */
const taskIdOf = (value: unknown): string => {
  try {
    return parseOrderId(value);
  } catch {
    throw new ApiError('Informe a tarefa do post (taskId).', 400);
  }
};

/** O slide a refazer (só no carrossel); ausente gera tudo o que falta. */
const slideOf = (value: unknown): number | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) throw new ApiError('Número de slide inválido.', 400);
  return value;
};

/** Corpo: { taskId, slide? } da tarefa `post` aprovada. Devolve { arte } (a tarefa `arte`, sem a imagem). */
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const taskId = taskIdOf(body.taskId);
      const slide = slideOf(body.slide);
      if (!hasImageAi()) throw new ApiError('Nenhuma IA de imagem está configurada. Adicione uma chave de API no servidor.', 503);
      const workspaceId = await currentWorkspaceId();
      const arte = await generateArt(artDeps(artRepo(), workspaceId), taskId, slide);
      return NextResponse.json({ arte });
    })
  );
}

/**
 * ?taskId= da tarefa `post`: devolve { arte } (null se ainda não há) e a estimativa de custo de uma imagem.
 * ?requestId= de um pedido: devolve { carrosseis } (para mostrar os slides no cartão do funil).
 */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const requestId = params.get('requestId');
    if (requestId !== null) {
      return NextResponse.json({ carrosseis: await getCarousels(artRepo(), await currentWorkspaceId(), taskIdOf(requestId)) });
    }
    const taskId = taskIdOf(params.get('taskId'));
    const workspaceId = await currentWorkspaceId();
    const arte = await getArt(artRepo(), workspaceId, taskId);
    return NextResponse.json({ arte, estimativa: artCost(), imagemConfigurada: hasImageAi() });
  });
}
