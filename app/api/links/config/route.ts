import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { newCode, parseConfigEdit } from '@/lib/capture/capture';
import { captureBaseUrl } from '@/lib/capture/owner';
import { prismaCaptureRepo } from '@/lib/capture/repo';

// Número de WhatsApp, texto do aceite, política de privacidade e o endereço da bio da empresa (atrás do login).

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const config = await (await prismaCaptureRepo()).config(workspaceId, newCode);
    return NextResponse.json({ config, baseUrl: captureBaseUrl() });
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const edit = parseConfigEdit(await jsonBody(req));
    const workspaceId = await currentWorkspaceId();
    const config = await (await prismaCaptureRepo()).saveConfig(workspaceId, edit, newCode);
    return NextResponse.json({ config, baseUrl: captureBaseUrl() });
  });
}
