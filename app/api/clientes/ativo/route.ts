import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { activatableClient } from '@/lib/clients-server';
import { handle } from '@/lib/db';
import { ACTIVE_CLIENT_COOKIE, ACTIVE_CLIENT_MAX_AGE } from '@/lib/workspace-select';

/** Troca o cliente ativo: confere que a empresa existe e grava o cookie `httpOnly`. O id do navegador nunca é confiado. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    if (typeof body.id !== 'string' || !body.id.trim()) throw new ApiError('Informe o cliente em "id".', 400);
    const client = await activatableClient(body.id.trim());

    const res = NextResponse.json({ ok: true, id: client.id, nome: client.nome });
    res.cookies.set(ACTIVE_CLIENT_COOKIE, client.id, {
      httpOnly: true,
      sameSite: 'lax',
      // Só marca Secure em HTTPS; em HTTP puro (rede local) o navegador descartaria o cookie.
      secure: (req.headers.get('x-forwarded-proto') ?? new URL(req.url).protocol.replace(':', '')) === 'https',
      path: '/',
      maxAge: ACTIVE_CLIENT_MAX_AGE
    });
    return res;
  });
}
