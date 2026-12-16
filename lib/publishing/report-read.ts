// Leitura dos números para os relatórios (E14). Sem Next e sem Prisma: os repositórios entram por parâmetro, então os
// testes não usam banco, rede nem chave. Só lê o que já foi coletado, de uma empresa por pedido (INV-3). Nada aqui
// devolve o token: o relatório leva só o nome da conta, o estado e os números.
import { ApiError } from '@/lib/api-error';
import { buildReport, resolvePeriod, type Report, type ReportType } from '@/lib/reports';
import { saoPauloDay } from '@/lib/publishing/account-insights';
import type { AccountReadRepo } from '@/lib/publishing/account-read';
import type { AccountRepo } from '@/lib/publishing/instagram-account';
import { listMedia, MEDIA_LIST_LIMIT, type MediaListRepo } from '@/lib/publishing/media-insights';

export interface ReadReportArgs {
  repo: AccountReadRepo;
  media: MediaListRepo;
  accounts: AccountRepo;
  workspaceId: string;
  /** Do pedido: ainda sem conferir. */
  tipo: string | null;
  inicio: string | null;
  fim: string | null;
  now?: () => Date;
}

/** Calcula o relatório pedido. Pedido inválido lança ApiError 400, com a mensagem em português. */
export async function readReport(args: ReadReportArgs): Promise<Report> {
  const { repo, media, accounts, workspaceId } = args;
  const now = (args.now ?? (() => new Date()))();
  const resolved = resolvePeriod({ tipo: args.tipo, inicio: args.inicio, fim: args.fim, today: saoPauloDay(now) });
  if (!resolved.ok) throw new ApiError(resolved.error, 400);
  const { periodo, anterior } = resolved;
  const tipo = args.tipo as ReportType;

  const account = await accounts.find(workspaceId);
  if (!account) {
    return buildReport({ tipo, periodo, anterior, conta: { conectada: false, username: null, estado: null }, rows: [], audience: null, media: [], now });
  }
  const [rows, audience, posts] = await Promise.all([
    repo.dailyRows(workspaceId, account.igUserId, anterior.inicio, periodo.fim),
    repo.latestAudience(workspaceId, account.igUserId),
    listMedia(media, workspaceId)
  ]);
  return buildReport({
    tipo,
    periodo,
    anterior,
    conta: { conectada: true, username: account.username, estado: account.estado },
    rows,
    audience,
    media: posts,
    mediaLimit: MEDIA_LIST_LIMIT,
    now
  });
}
