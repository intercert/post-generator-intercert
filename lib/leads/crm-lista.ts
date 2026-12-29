// Leitura dos leads do CRM (GET {CRM_API_URL}Api/leads). Só no servidor: o token nunca vai ao navegador nem ao log.
import { decodeText } from './crm-lista-view';
import { ApiError } from '@/lib/api-error';

// Com mais de 2 mil leads, a primeira leitura do CRM já passou de 10 s em produção
export const CRM_LIST_TIMEOUT_MS = 30_000;

const FIELDS = ['nome', 'telefone', 'email', 'usuario_atribuido', 'nome_usuario', 'id_cliente', 'id_origem', 'lead_ganho', 'interesses', 'anotacoes', 'created_at'] as const;

export type CrmLead = { idleads: string } & Partial<Record<(typeof FIELDS)[number], string>>;

export type CrmLeadsErrorKind = 'configuracao' | 'token' | 'metodo' | 'status' | 'resposta' | 'rede';

export class CrmLeadsError extends ApiError {
  constructor(
    readonly kind: CrmLeadsErrorKind,
    message: string,
    status: number,
    readonly upstreamStatus?: number
  ) {
    super(message, status);
    this.name = 'CrmLeadsError';
  }
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

function readConfig(env: Record<string, string | undefined>): { url: URL; token: string } {
  const base = env.CRM_API_URL?.trim();
  const token = env.CRM_API_TOKEN?.trim();
  const missing = [!base && 'CRM_API_URL', !token && 'CRM_API_TOKEN'].filter(Boolean);
  if (!base || !token) throw new CrmLeadsError('configuracao', `Falta configurar a leitura do CRM no servidor: ${missing.join(' e ')}. Peça a quem cuida do sistema.`, 503);

  const invalid = new CrmLeadsError('configuracao', 'O endereço do CRM (CRM_API_URL) precisa começar com https:// (http só em localhost) e não pode ter usuário nem senha.', 503);
  let url: URL;
  try {
    url = new URL('Api/leads', base.endsWith('/') ? base : `${base}/`);
  } catch {
    throw invalid;
  }
  const safe = url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname));
  if (!safe || url.username || url.password) throw invalid;
  return { url, token };
}

function toLead(item: unknown): CrmLead | null {
  if (typeof item !== 'object' || item === null) return null;
  const row = item as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? decodeText(String(value)).trim() : '');
  const idleads = text(row.idleads);
  if (!idleads) return null;
  const lead: CrmLead = { idleads };
  for (const field of FIELDS) {
    const value = text(row[field]);
    if (value) lead[field] = value;
  }
  return lead;
}

export async function getLeads(env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): Promise<CrmLead[]> {
  const { url, token } = readConfig(env);
  const noAnswer = () => new CrmLeadsError('rede', 'O CRM não respondeu a tempo. Tente de novo em instantes.', 504);

  let res: Response;
  try {
    res = await fetcher(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(CRM_LIST_TIMEOUT_MS)
    });
  } catch {
    throw noAnswer();
  }

  if (res.status === 401) throw new CrmLeadsError('token', 'O CRM recusou o token de acesso. Avise quem cuida do sistema.', 502, 401);
  if (res.status === 405) throw new CrmLeadsError('metodo', 'O CRM não aceitou a consulta (status 405). Avise quem cuida do sistema.', 502, 405);
  if (res.status !== 200) throw new CrmLeadsError('status', `O CRM respondeu com erro (status ${res.status}). Tente de novo; se continuar, avise quem cuida do sistema.`, 502, res.status);

  let body: unknown;
  try {
    body = JSON.parse(await res.text());
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) throw noAnswer();
    throw new CrmLeadsError('resposta', 'O CRM devolveu uma resposta que não dá para ler. Avise quem cuida do sistema.', 502, 200);
  }
  if (!Array.isArray(body)) throw new CrmLeadsError('resposta', 'O CRM devolveu uma resposta em formato inesperado. Avise quem cuida do sistema.', 502, 200);
  return body.map(toLead).filter((lead): lead is CrmLead => lead !== null);
}
