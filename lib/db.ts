// Acesso ao banco para as rotas: a empresa atual e o tratamento padrão de erros.
import { NextResponse } from 'next/server';
import { ApiError, errorResponse } from '@/lib/api-error';
import { MAX_POSTS_PER_DAY, parseSlot, type Slot } from '@/lib/calendar';
import { readDbEnv } from '@/lib/db-env';
import { getPrisma } from '@/lib/prisma';
import { ACTIVE_CLIENT_COOKIE, chooseWorkspaceId } from '@/lib/workspace-select';

const DEFAULT_SLUG = 'default';
const DEFAULT_NAME = 'Minha empresa';

// Só o id da empresa padrão fica em memória (ele não muda). A empresa escolhida pelo cookie NUNCA entra aqui: vale por pedido.
let cachedDefaultId: string | null = null;

async function defaultWorkspaceId(): Promise<string> {
  if (cachedDefaultId) return cachedDefaultId;
  const workspace = await getPrisma().workspace.upsert({
    where: { slug: DEFAULT_SLUG },
    update: {},
    create: { slug: DEFAULT_SLUG, name: DEFAULT_NAME },
    select: { id: true }
  });
  cachedDefaultId = workspace.id;
  return workspace.id;
}

/** O cliente ativo gravado no cookie deste pedido, ou null fora de pedido da web (jobs, testes, scripts) e sem cookie. */
async function activeClientCookie(): Promise<string | null> {
  try {
    const { cookies } = await import('next/headers');
    return (await cookies()).get(ACTIVE_CLIENT_COOKIE)?.value ?? null;
  } catch {
    // cookies() só existe dentro de um pedido do Next; fora dele vale a empresa padrão
    return null;
  }
}

/**
 * Empresa atual: o cliente ativo do cookie `cliente_ativo` quando o pedido vem da web e a empresa existe e está ativa;
 * em qualquer outro caso (sem cookie, empresa apagada ou inativa, jobs, testes, scripts) a empresa padrão ("default",
 * criada na primeira chamada). O id do cookie nunca é confiado: é conferido no banco a cada pedido.
 */
export async function currentWorkspaceId(): Promise<string> {
  const cookie = await activeClientCookie();
  if (!cookie) return defaultWorkspaceId();
  const row = await getPrisma().workspace.findUnique({
    where: { id: cookie },
    select: { id: true, clientProfile: { select: { ativo: true } } }
  });
  // Empresa sem ficha (a padrão, criada antes dos clientes) conta como ativa
  const workspaces = row ? [{ id: row.id, ativo: row.clientProfile?.ativo ?? true }] : [];
  return chooseWorkspaceId({ cookie, workspaces, defaultId: await defaultWorkspaceId() });
}

/** Executa a rota e converte erros em respostas JSON claras (banco fora do ar, dado inválido...). */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error, 'da API');
    console.error('Erro na API:', error);
    const dbProblem = await describeDbError(error);
    if (dbProblem) {
      // O detalhe (endereço, usuário, variável que falta) é para quem cuida do servidor: vai só para o log
      console.error('Banco de dados:', dbProblem);
      return NextResponse.json({ error: ownerMessage(dbProblem) }, { status: 503 });
    }
    return NextResponse.json({ error: 'Erro interno no servidor.' }, { status: 500 });
  }
}

/** O que o dono lê: sem nome de variável, endereço ou comando. */
function ownerMessage(detail: string): string {
  if (detail === MISSING_TABLES) return 'O sistema precisa terminar de ser atualizado. Avise quem cuida dele.';
  if (detail.includes(SLOW_DB)) return 'O sistema está demorando para responder. Tente de novo em instantes.';
  return 'Não foi possível acessar os seus dados agora. Tente de novo em alguns minutos; se continuar, avise quem cuida do sistema.';
}

const MISSING_TABLES = 'O banco está sem as tabelas ou colunas desta versão do app. Rode "npm run db:migrate" no servidor.';
const SLOW_DB = 'aceitou a conexão agora, mas demorou demais para responder';

/** Texto e códigos de um erro e de toda a cadeia de causas (o Prisma e o driver embrulham o erro original). */
function errorTrail(error: unknown): { text: string; codes: string[] } {
  const parts: string[] = [];
  const codes: string[] = [];
  let current: unknown = error;
  for (let depth = 0; current && depth < 6; depth++) {
    const e = current as { message?: unknown; code?: unknown; errno?: unknown; cause?: unknown };
    if (typeof e.message === 'string') parts.push(e.message);
    for (const c of [e.code, e.errno]) if (typeof c === 'string' || typeof c === 'number') codes.push(String(c));
    current = e.cause;
  }
  return { text: parts.join(' | '), codes };
}

type DbTarget = { host: string; port: number; user: string; database: string };

function readTarget(): DbTarget | null {
  try {
    return readDbEnv();
  } catch {
    return null;
  }
}

/** Traduz o erro de conexão em uma frase técnica (para o log); null se não for um problema de conexão que a gente reconheça. */
function classifyDbError(error: unknown, db: DbTarget | null): string | null {
  const { text, codes } = errorTrail(error);
  const has = (...needles: string[]) => needles.some((n) => codes.includes(n) || text.includes(n));
  const where = db ? `${db.host}:${db.port}` : 'o servidor do banco';

  if (has('ER_ACCESS_DENIED_ERROR', '1045')) {
    return `O MySQL em ${where} recusou o usuário "${db?.user ?? ''}": a senha está errada ou o usuário não tem permissão para conectar a partir do IP deste servidor.`;
  }
  if (has('ER_CANNOT_RETRIEVE_RSA_KEY', '45044')) {
    return `O MySQL em ${where} usa a senha "caching_sha2" e o app não conseguiu pegar a chave pública para entrar. Remova DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false do ambiente (ou ligue TLS no MySQL).`;
  }
  if (has('ER_BAD_DB_ERROR', 'ER_DBACCESS_DENIED_ERROR', '1049', '1044')) {
    return `O banco "${db?.database ?? ''}" não existe em ${where} ou o usuário "${db?.user ?? ''}" não tem acesso a ele.`;
  }
  if (has('ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR', '1146', '1054', 'P2021', 'P2022')) {
    return MISSING_TABLES;
  }
  if (has('ENOTFOUND', 'EAI_AGAIN', 'getaddrinfo')) {
    return `Não encontrei o endereço ${db?.host ?? 'do banco'}. Confira DB_HOST.`;
  }
  if (has('ECONNREFUSED')) {
    return `O servidor em ${where} não aceitou a conexão. Confira se o MySQL está ligado, se a porta está certa e se o firewall libera este servidor.`;
  }
  if (has('ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH') || /connection timeout|connect timeout/i.test(text)) {
    return `Sem resposta de ${where}. Este servidor provavelmente não alcança esse endereço (IP de rede interna, firewall ou VPN).`;
  }
  return null;
}

// O pool do driver esconde o motivo atrás de "pool timeout"; uma conexão avulsa mostra o erro de verdade.
// O resultado fica 30 s em memória para uma queda do banco não gerar uma sondagem por requisição.
let probeCache: { at: number; message: string | null } | null = null;

async function probeDb(db: DbTarget & { password: string }): Promise<string | null> {
  if (probeCache && Date.now() - probeCache.at < 30_000) return probeCache.message;
  let message: string | null;
  try {
    const { createConnection } = await import('mariadb');
    const connection = await createConnection({ ...db, connectTimeout: 3000 });
    await connection.end();
    message = `O banco em ${db.host}:${db.port} ${SLOW_DB}.`;
  } catch (probeError) {
    message = classifyDbError(probeError, db);
  }
  probeCache = { at: Date.now(), message };
  return message;
}

/** O motivo técnico de o banco não ter respondido (para o log); null se o erro não parece ser do banco. */
async function describeDbError(error: unknown): Promise<string | null> {
  const { text } = errorTrail(error);

  if (text.includes('Configuração do banco incompleta') || text.includes('DB_PORT inválida')) {
    return `${text.split(' | ')[0]} (confira as variáveis de ambiente do servidor e reinicie o app depois de mudá-las).`;
  }

  const db = readTarget();
  const direct = classifyDbError(error, db);
  if (direct) return direct;

  if (/pool timeout/i.test(text) && db) {
    try {
      return await probeDb(readDbEnv());
    } catch {
      return null;
    }
  }
  return null;
}

/** Posição do post no dia, vinda de ?slot= (1 ou 2; sem o parâmetro vale 1). */
export function slotOf(req: Request): Slot {
  const raw = new URL(req.url).searchParams.get('slot');
  if (raw === null) return 1;
  const slot = parseSlot(raw);
  if (!slot) throw new ApiError(`Posição inválida. Use um número de 1 a ${MAX_POSTS_PER_DAY}.`, 400);
  return slot;
}
