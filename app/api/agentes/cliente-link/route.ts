import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { createLink, linkStatus, statusByTask } from '@/lib/agents/client-approval';
import { clientLinkBase, clientLinkUrl } from '@/lib/agents/client-link-url';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { currentWorkspaceId, handle } from '@/lib/db';

// Do DONO (atrás do login, como todas as rotas). O link para o cliente ver um post e responder sem login.
// O código sai UMA vez, na resposta do POST; o GET devolve só o estado e a resposta do cliente, nunca o código (que o banco
// nem guarda). A resposta do cliente não aprova nem recusa nada: quem decide é o dono (AD-8).

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** Cria o link de uma tarefa (`{ taskId }`) ou de um post do calendário (`{ date, slot }`); `dias` de 1 a 30 (padrão 7). */
export async function POST(req: Request) {
  await connection();
  return handle(async () => {
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    // Confere o endereço ANTES de criar: um link que não abre para o cliente não deve ficar ativo
    const base = clientLinkBase();
    const { codigo, expiraEm } = await createLink(approvalDeps(), workspaceId, body);
    return NextResponse.json({ url: clientLinkUrl(base, codigo), expiraEm: expiraEm.toISOString() }, { headers: NO_STORE });
  });
}

/** `?taskId=` ou `?date=&slot=`: o estado do link do item. `?taskIds=a,b,c` (até 100): o estado de cada tarefa que já teve um. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const params = new URL(req.url).searchParams;
    const workspaceId = await currentWorkspaceId();
    const many = params.get('taskIds');
    if (many !== null) {
      const ids = many.split(',').filter(Boolean);
      if (ids.length > 100) throw new ApiError('Peça no máximo 100 tarefas de uma vez.', 400);
      return NextResponse.json({ itens: await statusByTask(approvalDeps(), workspaceId, ids) }, { headers: NO_STORE });
    }
    const status = await linkStatus(approvalDeps(), workspaceId, { taskId: params.get('taskId') ?? undefined, date: params.get('date') ?? undefined, slot: params.get('slot') ?? undefined });
    return NextResponse.json({ link: status }, { headers: NO_STORE });
  });
}
