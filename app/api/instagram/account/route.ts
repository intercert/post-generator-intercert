import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { connectAccount, disconnectAccount, getAccount } from '@/lib/publishing/instagram-account';
import { metaProvider } from '@/lib/publishing/instagram-meta';

// Conta do Instagram da empresa atual. Nenhuma resposta traz o token: só o AccountView (perfil e estado).

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await getAccount(prismaAccountRepo(), workspaceId));
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    const view = await connectAccount({ repo: prismaAccountRepo(), provider: metaProvider(), workspaceId, body });
    return NextResponse.json(view);
  });
}

export async function DELETE() {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await disconnectAccount(prismaAccountRepo(), workspaceId));
  });
}
