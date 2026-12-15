// Segredo das rotas de job (/api/jobs/...). Elas ficam fora do login (quem chama é o agendador do servidor, não uma
// pessoa) e se protegem por este segredo, enviado em "Authorization: Bearer <JOBS_SECRET>". Só Web Crypto.
import { createHash, timingSafeEqual } from 'node:crypto';

export type JobAuth = 'ok' | 'sem-segredo-configurado' | 'recusado';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Confere o segredo em tempo constante (compara os hashes, que têm sempre o mesmo tamanho). */
export function checkJobSecret(req: Request, env: Record<string, string | undefined> = process.env): JobAuth {
  const secret = env.JOBS_SECRET?.trim();
  if (!secret) return 'sem-segredo-configurado';
  const header = req.headers.get('authorization') ?? '';
  const given = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() ?? '';
  return given && timingSafeEqual(digest(given), digest(secret)) ? 'ok' : 'recusado';
}
