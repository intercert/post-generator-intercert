// Cola das rotas PÚBLICAS da captura: limite de tentativas, cabeçalhos e erros sem detalhe do servidor (por isso não usa
// `handle()` de `lib/db.ts`). O IP nunca é guardado nem registrado: o limitador só vê um resumo dele com um segredo
// sorteado a cada início do processo, e vive só na memória (veja `rate-limit.ts`).
import { createHmac, randomBytes } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { clientIp } from '@/lib/agents/client-approval';
import { CAPTURE_LIMITS } from '@/lib/capture/types';
import { createRateLimiter } from '@/lib/rate-limit';

const WINDOW = 10 * 60 * 1000;
const FAILS_MAX = 15;

export interface CaptureGuard {
  /** Lança 429 quando passou do limite. */
  check(headers: Pick<Headers, 'get'>, codigo: string, kind: 'ver' | 'envio'): void;
  failed(headers: Pick<Headers, 'get'>): void;
  /** Este clique conta? O mesmo aparelho reabrindo o mesmo link em dez minutos conta uma vez. */
  countsClick(headers: Pick<Headers, 'get'>, codigo: string): boolean;
}

export function createCaptureGuard(now: () => number = Date.now): CaptureGuard {
  const salt = randomBytes(32);
  const digest = (value: string) => createHmac('sha256', salt).update(value).digest('base64url').slice(0, 24);
  const limiter = (max: number) => createRateLimiter({ windowMs: WINDOW, max, now });
  const views = limiter(120);
  const sends = limiter(5);
  const sendsPerLink = limiter(60);
  const sendsTotal = limiter(200);
  const fails = limiter(FAILS_MAX);
  const clicks = limiter(1);
  return {
    check(headers, codigo, kind) {
      const ip = digest(clientIp(headers));
      let ok = views.hit(ip) && fails.count(ip) < FAILS_MAX;
      // O total e o por link seguram quem troca o cabeçalho de IP a cada pedido
      if (ok && kind === 'envio') ok = sends.hit(ip) && sendsPerLink.hit(digest(codigo)) && sendsTotal.hit('total');
      if (!ok) throw new ApiError('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
    },
    failed(headers) {
      fails.hit(digest(clientIp(headers)));
    },
    countsClick(headers, codigo) {
      const ip = clientIp(headers);
      // Sem o cabeçalho do proxy reverso todos parecem o mesmo aparelho: melhor contar do que perder cliques
      return ip === 'desconhecido' || clicks.hit(digest(`${ip}|${headers.get('user-agent') ?? ''}|${codigo}`));
    }
  };
}

const globalForGuard = globalThis as unknown as { __captureGuard?: CaptureGuard };
export const captureGuard = (): CaptureGuard => (globalForGuard.__captureGuard ??= createCaptureGuard());

export const PUBLIC_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'
} as const;

/** Roda a rota pública: aplica o limite, conta as falhas (link que não vale) e responde sem detalhe do servidor. */
export async function publicRoute(req: Request, codigo: string, kind: 'ver' | 'envio', run: () => Promise<unknown>): Promise<Response> {
  const guard = captureGuard();
  try {
    guard.check(req.headers, codigo, kind);
    return Response.json(await run(), { headers: PUBLIC_HEADERS });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) guard.failed(req.headers);
      return Response.json({ error: error.message }, { status: error.status, headers: { ...PUBLIC_HEADERS, ...(error.status === 429 ? { 'Retry-After': '600' } : {}) } });
    }
    console.error('Erro na captura pública:', error);
    return Response.json({ error: 'Não foi possível abrir agora. Tente de novo em instantes.' }, { status: 500, headers: PUBLIC_HEADERS });
  }
}

/** Lê o corpo com teto de tamanho (o declarado e o real). */
export async function readBody(req: Request): Promise<unknown> {
  const tooBig = () => new ApiError('Resposta grande demais.', 413);
  if (Number(req.headers.get('content-length') ?? 0) > CAPTURE_LIMITS.corpo) throw tooBig();
  const text = await req.text();
  if (text.length > CAPTURE_LIMITS.corpo) throw tooBig();
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('Resposta inválida.', 400);
  }
}
