// Monta o relatório de anúncios de uma empresa. Sem Next e sem Prisma: contas, configuração e provedor entram por
// parâmetro, então os testes não usam banco, rede nem chave. Usa o token da Meta guardado na conta do Instagram,
// sempre com `guardProvider` (token recusado marca a conta). O token nunca entra no relatório.
import { ApiError } from '@/lib/api-error';
import type { AdsConfigRepo } from '@/lib/ads/config';
import { numbersOf, type AdsProvider, type DateRange } from '@/lib/ads/meta-ads';
import type { AdsConfig, AdsDay, AdsPeriod, AdsPixel, AdsReport } from '@/lib/ads/types';
import { guardProvider, isTokenRefusal } from '@/lib/publishing/account-health';
import type { AccountRepo } from '@/lib/publishing/instagram-account';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

const DAY = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<AdsPeriod, number> = { hoje: 1, '7d': 7, '30d': 30, '90d': 90 };
/** A Meta só entrega poucos dias de estatísticas do Pixel. */
export const PIXEL_MAX_DAYS = 7;
const FALLBACK_ZONE = 'America/Sao_Paulo';

/** Limite de pedidos (conta, aplicativo ou anúncios). */
const LIMIT_CODES: readonly number[] = [4, 17, 32, 613, 80000, 80004];
/** Falta de acesso: permissão (3, 10, 200, 294) ou objeto que o token não enxerga (100). */
const ACCESS_PROBLEM_CODES: readonly number[] = [3, 10, 200, 294];
const UNSEEN_OBJECT_CODE = 100;

export function parsePeriod(raw: string | null): AdsPeriod {
  if (raw === null) return '7d';
  if (Object.hasOwn(PERIOD_DAYS, raw)) return raw as AdsPeriod;
  throw new ApiError('Período inválido.', 400);
}

/** O dia (YYYY-MM-DD) em que `date` cai no fuso da conta de anúncios, que é o que a Meta usa nos relatórios. */
export function dayIn(date: Date, timeZone: string): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  try {
    return format(timeZone);
  } catch {
    return format(FALLBACK_ZONE);
  }
}

/** O período termina hoje (que ainda está acontecendo) e começa N-1 dias antes. */
export function rangeOf(period: AdsPeriod, now: Date, timeZone: string): DateRange {
  const ate = dayIn(now, timeZone);
  const [y, m, d] = ate.split('-').map(Number);
  const desde = new Date(Date.UTC(y, m - 1, d - (PERIOD_DAYS[period] - 1))).toISOString().slice(0, 10);
  return { desde, ate };
}

/** Todos os dias do período, em ordem; o que a Meta não devolveu fica nulo, sem zero inventado. */
export function fillDays(range: DateRange, dias: AdsDay[]): AdsDay[] {
  const byDay = new Map(dias.map((d) => [d.dia, d]));
  const out: AdsDay[] = [];
  for (let t = Date.parse(`${range.desde}T00:00:00Z`); t <= Date.parse(`${range.ate}T00:00:00Z`); t += DAY) {
    const dia = new Date(t).toISOString().slice(0, 10);
    out.push(byDay.get(dia) ?? { dia, ...numbersOf({}) });
  }
  return out;
}

function isLimit(error: unknown): boolean {
  return error instanceof MetaRefusal && error.code !== undefined && LIMIT_CODES.includes(error.code);
}

function isAccessProblem(error: unknown): boolean {
  return error instanceof MetaRefusal && error.code !== undefined && ACCESS_PROBLEM_CODES.includes(error.code);
}

/** O que a Meta disse, sem as traduções feitas para a conta do Instagram. */
function metaText(error: MetaRefusal): string {
  const code = error.code === undefined ? '' : ` (código ${error.code})`;
  return error.detail ? `Resposta da Meta: ${error.detail}${code}` : `A Meta recusou o pedido${code}.`;
}

/** Pergunta à Meta o que o token pode fazer, para dizer exatamente o que falta. */
async function diagnose(provider: AdsProvider, token: string, error: MetaRefusal, config: AdsConfig): Promise<AdsReport> {
  let permissoes: string[] | null = null;
  try {
    permissoes = await provider.lerPermissoes(token);
  } catch {
    // sem a lista, a mensagem cobre as duas causas
  }
  const temAdsRead = permissoes === null ? null : permissoes.includes('ads_read') || permissoes.includes('ads_management');
  const cause =
    temAdsRead === false
      ? 'O token guardado não tem a permissão ads_read.'
      : temAdsRead === true
        ? 'O token tem a permissão de anúncios, mas não enxerga essa conta. Confira o ID e se o usuário de sistema foi adicionado à conta de anúncios.'
        : 'A Meta não deixou o token ler essa conta de anúncios.';
  return { estado: 'sem-permissao', mensagem: `${cause} ${metaText(error)}`, temAdsRead, permissoes, config };
}

interface ReportArgs {
  accounts: AccountRepo;
  configs: AdsConfigRepo;
  provider: AdsProvider;
  workspaceId: string;
  periodo: AdsPeriod;
  env?: Env;
  now?: Date;
}

export async function readAdsReport({ accounts, configs, provider, workspaceId, periodo, env, now = new Date() }: ReportArgs): Promise<AdsReport> {
  const account = await accounts.find(workspaceId);
  if (!account) return { estado: 'sem-token' };
  const config = await configs.find(workspaceId);
  if (!config) return { estado: 'sem-configuracao' };

  const token = decryptToken(account.tokenCifrado, readEncryptionKey(env));
  const meta = guardProvider(provider, { accounts, workspaceId, account });
  const refused = (): AdsReport => ({
    estado: 'token-recusado',
    mensagem: 'A Meta recusou o token guardado: está vencido ou foi revogado. Gere um token novo e cole em Ajustes > Instagram.'
  });

  /** Traduz o erro de uma leitura da conta de anúncios no estado da tela. */
  const failure = async (error: unknown): Promise<AdsReport> => {
    if (isTokenRefusal(error)) return refused();
    if (isLimit(error)) {
      return { estado: 'limite', mensagem: 'A Meta limitou os pedidos por agora. Espere alguns minutos e tente de novo.' };
    }
    if (isAccessProblem(error)) return diagnose(meta, token, error as MetaRefusal, config);
    if (error instanceof MetaRefusal) return { estado: 'erro', mensagem: metaText(error), config };
    if (error instanceof ApiError) return { estado: 'erro', mensagem: error.message, config };
    throw error;
  };

  let conta;
  try {
    conta = await meta.lerConta(token, config.adAccountId);
  } catch (error) {
    // Ao ler a própria conta, "objeto não encontrado" quer dizer ID errado ou conta não liberada para o token
    if (error instanceof MetaRefusal && error.code === UNSEEN_OBJECT_CODE) return diagnose(meta, token, error, config);
    return failure(error);
  }

  const range = rangeOf(periodo, now, conta.fuso);
  try {
    const totais = await meta.lerTotais(token, config.adAccountId, range);
    const [campanhas, anuncios, porDia] = totais
      ? await Promise.all([
          meta.lerLinhas(token, config.adAccountId, 'campaign', range),
          meta.lerLinhas(token, config.adAccountId, 'ad', range),
          meta.lerDias(token, config.adAccountId, range)
        ])
      : [
          { linhas: [], cortado: false },
          { linhas: [], cortado: false },
          []
        ];
    const pixel = await readPixel(meta, token, config.pixelId, periodo, now, conta.fuso);
    return {
      estado: 'ok',
      config,
      conta,
      desde: range.desde,
      ate: range.ate,
      totais,
      dias: totais ? fillDays(range, porDia) : [],
      campanhas: campanhas.linhas,
      anuncios: anuncios.linhas,
      cortado: campanhas.cortado || anuncios.cortado,
      pixel
    };
  } catch (error) {
    return failure(error);
  }
}

/** O Pixel é um complemento: se falhar, o resto do relatório continua. Só o token recusado derruba tudo. */
async function readPixel(
  provider: AdsProvider,
  token: string,
  pixelId: string | null,
  periodo: AdsPeriod,
  now: Date,
  timeZone: string
): Promise<AdsPixel> {
  if (!pixelId) return { estado: 'sem-pixel' };
  const days = Math.min(PERIOD_DAYS[periodo], PIXEL_MAX_DAYS);
  // "Hoje" começa à meia-noite da conta; os demais contam dias inteiros para trás a partir de agora
  const since = periodo === 'hoje' ? startOfDay(now, timeZone) : new Date(now.getTime() - days * DAY);
  try {
    const info = await provider.lerPixel(token, pixelId);
    const eventos = await provider.lerEventosDoPixel(token, pixelId, since, now);
    return { estado: 'ok', ...info, desde: dayIn(since, timeZone), ate: dayIn(now, timeZone), eventos };
  } catch (error) {
    if (isTokenRefusal(error)) throw error;
    if (!(error instanceof ApiError)) throw error;
    const message = error instanceof MetaRefusal ? metaText(error) : error.message;
    if (isAccessProblem(error) || (error instanceof MetaRefusal && error.code === UNSEEN_OBJECT_CODE)) {
      return { estado: 'sem-permissao', mensagem: `O token não conseguiu ler esse Pixel. Confira o ID e o acesso do usuário de sistema ao conjunto de dados. ${message}` };
    }
    return { estado: 'erro', mensagem: message };
  }
}

/** A meia-noite de hoje no fuso da conta, aproximada pela hora local lida do próprio fuso. */
export function startOfDay(now: Date, timeZone: string): Date {
  const options = { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' } as const;
  let text: string;
  try {
    text = new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(now);
  } catch {
    text = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: FALLBACK_ZONE }).format(now);
  }
  const [h, m, s] = text.split(':').map(Number);
  return new Date(now.getTime() - (((h % 24) * 60 + m) * 60 + s) * 1000 - now.getMilliseconds());
}
