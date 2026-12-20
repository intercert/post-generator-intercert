import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { prismaBusinessRepo } from '@/lib/business/repo';
import { parseBusiness } from '@/lib/business/validate';
import { currentWorkspaceId, handle } from '@/lib/db';

// Ficha do negócio do cliente ativo. Contrato em lib/business/types.ts.
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json({ ficha: await prismaBusinessRepo().find(await currentWorkspaceId()) }));
}

export async function PUT(req: Request) {
  return handle(async () => {
    const ficha = parseBusiness((await jsonBody(req)).ficha);
    return NextResponse.json({ ficha: await prismaBusinessRepo().save(await currentWorkspaceId(), ficha) });
  });
}
