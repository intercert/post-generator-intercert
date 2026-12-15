import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { checkAccount } from '@/lib/publishing/account-health';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { metaProvider } from '@/lib/publishing/instagram-meta';

// "Conferir agora": a Meta lê o perfil com o token guardado (não publica nada nem gasta cota). Token recusado marca a
// conta; token aceito de uma conta marcada a devolve a conectada. A resposta é só o AccountView, nunca o token.
export async function POST() {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await checkAccount({ repo: prismaAccountRepo(), provider: metaProvider(), workspaceId }));
  });
}
