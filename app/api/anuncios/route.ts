import { NextResponse, connection } from 'next/server';
import { prismaAdsConfigRepo } from '@/lib/ads/config-repo';
import { metaAdsProvider } from '@/lib/ads/meta-ads';
import { parsePeriod, readAdsReport } from '@/lib/ads/report';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';

// Resultados dos anúncios da empresa atual, lidos na hora da Meta (só leitura). Atrás do login (proxy.ts). A resposta
// nunca traz o token. Falta de permissão, limite e recusa da Meta vêm como `estado`, não como erro.

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const periodo = parsePeriod(new URL(req.url).searchParams.get('periodo'));
    const workspaceId = await currentWorkspaceId();
    const report = await readAdsReport({
      accounts: prismaAccountRepo(),
      configs: prismaAdsConfigRepo(),
      provider: metaAdsProvider(),
      workspaceId,
      periodo
    });
    return NextResponse.json(report);
  });
}
