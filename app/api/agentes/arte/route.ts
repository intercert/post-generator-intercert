import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { generateArt, getArt } from '@/lib/agents/art-director';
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

/** Corpo: { taskId } da tarefa `post` aprovada. Devolve { arte } (a tarefa `arte`, sem a imagem). */
export async function POST(req: Request) {
  return withKeepAlive(() =>
    handle(async () => {
      const body = await jsonBody(req);
      const taskId = taskIdOf(body.taskId);
      if (!hasImageAi()) throw new ApiError('Nenhuma IA de imagem está configurada. Adicione uma chave de API no servidor.', 503);
      const workspaceId = await currentWorkspaceId();
      const arte = await generateArt(artDeps(artRepo(), workspaceId), taskId);
      return NextResponse.json({ arte });
    })
  );
}

/** ?taskId= da tarefa `post`: devolve { arte } (null se ainda não há) e a estimativa de custo para o aviso do botão. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const taskId = taskIdOf(new URL(req.url).searchParams.get('taskId'));
    const workspaceId = await currentWorkspaceId();
    const arte = await getArt(artRepo(), workspaceId, taskId);
    return NextResponse.json({ arte, estimativa: artCost(), imagemConfigurada: hasImageAi() });
  });
}
