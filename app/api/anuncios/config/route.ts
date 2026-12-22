import { NextResponse } from 'next/server';
import { parseAdsConfig } from '@/lib/ads/config';
import { prismaAdsConfigRepo } from '@/lib/ads/config-repo';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';

// Qual conta de anúncios e qual Pixel a empresa atual lê. Só grava os IDs no painel: nada muda na Meta.

export async function PUT(req: Request) {
  return handle(async () => {
    const config = parseAdsConfig(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await prismaAdsConfigRepo().save(workspaceId, config));
  });
}
