// Erros das rotas de API: um só formato para todas. O erro esperado vira { error } com o status escolhido;
// qualquer outro vira 500 genérico (o detalhe fica só no log). Sem dependência de banco, de IA nem do Next.

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

/** Lê o corpo da requisição como um objeto JSON; lista, texto solto e corpo vazio viram ApiError 400. */
export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await req.json();
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // cai no erro abaixo
  }
  throw new ApiError('Corpo da requisição inválido. Envie um JSON.', 400);
}

/** Resposta de erro da rota: ApiError mantém mensagem e status; o resto vira 500 e vai para o log com a `tag` da rota. */
export function errorResponse(error: unknown, tag: string): Response {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(`Erro na rota ${tag}:`, error);
  return Response.json({ error: 'Erro interno no servidor.' }, { status: 500 });
}
