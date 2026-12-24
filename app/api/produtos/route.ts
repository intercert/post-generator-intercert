import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { createProduct } from '@/lib/products/chat';
import { prismaProductRepo } from '@/lib/products/repo';

/** Os produtos e serviços da empresa em uso. */
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json({ produtos: await prismaProductRepo().list(await currentWorkspaceId()) }));
}

export async function POST(req: Request) {
  return handle(async () => {
    const produto = await createProduct(prismaProductRepo(), await currentWorkspaceId(), await jsonBody(req));
    return NextResponse.json({ produto }, { status: 201 });
  });
}
