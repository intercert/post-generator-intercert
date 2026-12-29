import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { boostDeps } from '@/lib/boost/server';
import { boostOptions, createBoost } from '@/lib/boost/service';
import { handle } from '@/lib/db';

// Impulsionar um post publicado. Atrás do login (proxy.ts). GET só lê o que a janela precisa; POST cria a campanha
// PAUSADA na Meta, depois da confirmação do dono. A resposta nunca traz o token.

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const midia = new URL(req.url).searchParams.get('midia');
    if (!midia) throw new ApiError('Escolha o post que vai ser impulsionado.', 400);
    return NextResponse.json(await boostOptions(await boostDeps(), midia));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    return NextResponse.json(await createBoost(await boostDeps(), body));
  });
}
