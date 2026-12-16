// Relatórios do painel (E14): mensal, semanal e de campanha, CALCULADOS na hora sobre os números já coletados. Funções
// puras, sem imports de servidor: servem à rota (que monta o relatório), à tela de impressão e aos testes. Nenhum
// número aqui vem de nova chamada à Meta. Nulo é "sem dado" e nunca vira zero nem queda (E14-REQ-05).
import { addDays, compareAligned, dayRange, heatmapFrom, longLabel, onlineSummary, sumKnown } from '@/lib/account-view';
import type { AudienceRow, DailyKey, DailyRow } from '@/lib/publishing/account-insights-types';
import { brDateParts, cardOfMedia, httpsOrNull, POST_KIND_LABELS, type MediaPostView, type PostKind } from '@/lib/publishing/media-view';

// ---------------------------------------------------------------- tipos e períodos

export type ReportType = 'mensal' | 'semanal' | 'campanha';

export const REPORT_TYPES: readonly ReportType[] = ['mensal', 'semanal', 'campanha'];

export const REPORT_TYPE_LABELS: Record<ReportType, string> = { mensal: 'Mensal', semanal: 'Semanal', campanha: 'Campanha' };

export function isReportType(value: unknown): value is ReportType {
  return value === 'mensal' || value === 'semanal' || value === 'campanha';
}

/** Dias de uma semana fechada. */
export const WEEK_DAYS = 7;
/** A campanha vai até um ano (366 dias), para a rota não montar um relatório de anos. */
export const MAX_CAMPAIGN_DAYS = 366;

export interface ReportPeriod {
  /** YYYY-MM-DD, inclusive. */
  inicio: string;
  /** YYYY-MM-DD, inclusive. */
  fim: string;
  dias: number;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** O texto é um dia real do calendário (2026-02-30 não é). */
export function isRealDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_RE.test(value)) return false;
  return addDays(value, 0) === value;
}

/** Quantos dias há de `from` a `to`, os dois inclusive. */
export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000) + 1;
}

function lastDayOfMonth(day: string): string {
  const [y, m] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

function periodOf(inicio: string, fim: string): ReportPeriod {
  return { inicio, fim, dias: daysBetween(inicio, fim) };
}

/** O período anterior, do mesmo tamanho, que termina na véspera do início. */
export function previousPeriod(period: ReportPeriod): ReportPeriod {
  const fim = addDays(period.inicio, -1);
  return periodOf(addDays(fim, -(period.dias - 1)), fim);
}

export type PeriodResult = { ok: true; periodo: ReportPeriod; anterior: ReportPeriod } | { ok: false; error: string };

/**
 * Confere o pedido e monta os períodos. `today` é o dia de hoje em São Paulo (YYYY-MM-DD): o relatório só vai até
 * ontem, porque o dia de hoje ainda não acabou. Mensal é um mês inteiro; semanal, 7 dias; campanha, de data a data.
 */
export function resolvePeriod(input: { tipo: unknown; inicio: unknown; fim: unknown; today: string }): PeriodResult {
  const { tipo, inicio, fim, today } = input;
  if (!isReportType(tipo)) return { ok: false, error: 'Tipo de relatório inválido. Use mensal, semanal ou campanha.' };
  if (inicio === null || inicio === undefined || inicio === '') return { ok: false, error: 'Informe a data inicial (inicio=AAAA-MM-DD).' };
  if (fim === null || fim === undefined || fim === '') return { ok: false, error: 'Informe a data final (fim=AAAA-MM-DD).' };
  if (!isRealDay(inicio)) return { ok: false, error: 'A data inicial não é válida. Use o formato AAAA-MM-DD.' };
  if (!isRealDay(fim)) return { ok: false, error: 'A data final não é válida. Use o formato AAAA-MM-DD.' };
  if (inicio > fim) return { ok: false, error: 'A data inicial vem depois da data final.' };
  if (fim >= today) return { ok: false, error: 'O relatório só vai até ontem: o dia de hoje ainda não terminou.' };

  const periodo = periodOf(inicio, fim);
  if (tipo === 'mensal' && (!inicio.endsWith('-01') || lastDayOfMonth(inicio) !== fim)) {
    return { ok: false, error: 'O relatório mensal vai do primeiro ao último dia de um mês.' };
  }
  if (tipo === 'semanal' && periodo.dias !== WEEK_DAYS) return { ok: false, error: 'O relatório semanal tem 7 dias.' };
  if (tipo === 'campanha' && periodo.dias > MAX_CAMPAIGN_DAYS) return { ok: false, error: `A campanha pode ter no máximo ${MAX_CAMPAIGN_DAYS} dias.` };
  return { ok: true, periodo, anterior: previousPeriod(periodo) };
}

const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;

/** "Novembro de 2026" para um dia YYYY-MM-DD. */
export function monthLabel(day: string): string {
  const name = MONTH_NAMES[Number(day.slice(5, 7)) - 1];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${day.slice(0, 4)}`;
}

/** Um relatório que a tela oferece: o tipo, o período e o nome. */
export interface ReportOption {
  tipo: ReportType;
  inicio: string;
  fim: string;
  titulo: string;
}

/** Os últimos `count` meses fechados, do mais recente ao mais antigo. */
export function closedMonths(today: string, count: number): ReportOption[] {
  const options: ReportOption[] = [];
  // O mês de hoje nunca está fechado: o último vai até o dia anterior ao dia 1
  let end = addDays(`${today.slice(0, 7)}-01`, -1);
  for (let i = 0; i < count; i++) {
    const inicio = `${end.slice(0, 7)}-01`;
    options.push({ tipo: 'mensal', inicio, fim: end, titulo: monthLabel(inicio) });
    end = addDays(inicio, -1);
  }
  return options;
}

/** As últimas `count` semanas fechadas (7 dias que terminam ontem, depois os 7 antes), da mais recente à mais antiga. */
export function closedWeeks(today: string, count: number): ReportOption[] {
  return Array.from({ length: count }, (_, i) => {
    const fim = addDays(today, -1 - i * WEEK_DAYS);
    const inicio = addDays(fim, -(WEEK_DAYS - 1));
    return { tipo: 'semanal' as const, inicio, fim, titulo: `${longLabel(inicio)} a ${longLabel(fim)}` };
  });
}

/** Os parâmetros do pedido, iguais na página do relatório, na rota JSON e na rota do CSV. */
export function reportQuery(tipo: ReportType, inicio: string, fim: string): string {
  return new URLSearchParams({ tipo, inicio, fim }).toString();
}

/** Endereço da página do relatório (a de imprimir): /relatorios/mensal?inicio=...&fim=... */
export function reportPagePath(tipo: ReportType, inicio: string, fim: string): string {
  return `/relatorios/${tipo}?${new URLSearchParams({ inicio, fim }).toString()}`;
}

/** Título do relatório pronto. */
export function reportTitle(tipo: ReportType, periodo: ReportPeriod): string {
  if (tipo === 'mensal') return `Relatório mensal: ${monthLabel(periodo.inicio)}`;
  return `Relatório ${tipo === 'semanal' ? 'semanal' : 'de campanha'}: ${longLabel(periodo.inicio)} a ${longLabel(periodo.fim)}`;
}

// ---------------------------------------------------------------- o relatório

export interface ReportMetric {
  /** Soma dos dias com dado; nulo quando nenhum dia tem dado. */
  total: number | null;
  /** O mesmo no período anterior. */
  anterior: number | null;
  /** Variação em %, só sobre os dias em que os DOIS períodos têm dado. Nulo quando não dá para comparar. */
  variacaoPercent: number | null;
  diasComDado: number;
  diasComDadoAnterior: number;
}

export interface ReportFollowers {
  /** Seguidores ganhos no período; nulo quando não há dado para calcular. */
  ganhos: number | null;
  anterior: number | null;
  variacaoPercent: number | null;
  /**
   * Como o número saiu: 'total' (último menos primeiro dia com o total de seguidores) ou 'novos' (soma dos seguidores
   * novos de cada dia, quando não há dois dias com o total).
   */
  fonte: 'total' | 'novos' | null;
  /** O total de seguidores mais recente no período. */
  totalAtual: number | null;
}

export interface ReportBestPost {
  /** ID da linha do painel, nunca o da Meta. */
  id: string;
  titulo: string;
  /** "12/12/2026" */
  data: string;
  /** "19h" */
  hora: string;
  tipo: string;
  alcance: number;
  interacoes: number | null;
  /** Só endereço https. */
  link: string | null;
}

export interface ReportPublications {
  total: number;
  /** Total do período anterior; nulo quando não há dado do período anterior. */
  anterior: number | null;
  porTipo: { tipo: PostKind; rotulo: string; quantidade: number }[];
  /** Posts do período que ainda não têm número de alcance coletado. */
  semNumeros: number;
}

export interface ReportBestTimes {
  /** "19h às 21h": as duas horas seguidas com mais seguidores online. */
  faixa: string;
  /** Média de seguidores online nessas duas horas. */
  mediaOnline: number;
  /** "quinta entre 18h e 21h" */
  pico: string | null;
  /** Quando o público foi lido (ISO). É a leitura mais recente, não a do período. */
  lidoEm: string;
}

export interface ReportDay {
  dia: string;
  alcance: number | null;
  interacoes: number | null;
  seguidoresNovos: number | null;
}

export interface Report {
  tipo: ReportType;
  titulo: string;
  periodo: ReportPeriod;
  anterior: ReportPeriod;
  /** Nome da conta e estado; nunca o token. */
  conta: { conectada: boolean; username: string | null; estado: string | null };
  /** Quando o relatório foi calculado (ISO). */
  geradoEm: string;
  /** Nenhuma linha de números da conta nem post neste período: o relatório diz "sem dados neste período". */
  semDados: boolean;
  alcance: ReportMetric;
  interacoes: ReportMetric;
  seguidores: ReportFollowers;
  melhorPost: ReportBestPost | null;
  /** Nulo quando o painel ainda não guardou nenhum post da conta. */
  publicacoes: ReportPublications | null;
  melhoresHorarios: ReportBestTimes | null;
  /** Um ponto por dia do período, com nulo no dia sem dado. */
  dias: ReportDay[];
  /** Dias do período que a Meta ainda pode ajustar. */
  diasProvisorios: number;
  avisos: string[];
}

export const NO_DATA_TEXT = 'Sem dados neste período';

export interface ReportInput {
  tipo: ReportType;
  periodo: ReportPeriod;
  anterior: ReportPeriod;
  conta: Report['conta'];
  /** As linhas diárias que cobrem o período anterior e o atual (a última linha de cada dia). */
  rows: readonly DailyRow[];
  audience: AudienceRow | null;
  /** As mídias da conta como a tela Posts as recebe. */
  media: readonly MediaPostView[];
  /** Quantas mídias a lista guarda no máximo. Com a lista cheia, o início do período pode ter ficado de fora. */
  mediaLimit?: number;
  now: Date;
}

/** Hoje em São Paulo (YYYY-MM-DD), o mesmo dia que a rota usa para fechar o período. */
export function saoPauloDayOf(date: Date): string {
  return new Date(date.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

/** O dia (YYYY-MM-DD, fuso de São Paulo) de um instante ISO. */
export function saoPauloDayOfIso(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

/** O valor de `key` em cada dia; nulo no dia sem linha ou sem esse número. */
function pick(byDay: ReadonlyMap<string, DailyRow>, days: readonly string[], key: DailyKey): (number | null)[] {
  return days.map((d) => byDay.get(d)?.[key] ?? null);
}

/** Variação em % de `current` sobre `previous`; nulo se algum falta ou o anterior é zero. */
export function percentChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function metricOf(byDay: ReadonlyMap<string, DailyRow>, days: readonly string[], previousDays: readonly string[], key: DailyKey): ReportMetric {
  const current = pick(byDay, days, key);
  const previous = pick(byDay, previousDays, key);
  return {
    total: sumKnown(current),
    anterior: sumKnown(previous),
    variacaoPercent: compareAligned(current, previous).deltaPercent,
    diasComDado: current.filter((v) => v !== null).length,
    diasComDadoAnterior: previous.filter((v) => v !== null).length
  };
}

/** Último menos primeiro dia com o total de seguidores; nulo se há menos de dois dias com o total. */
function gainedByTotal(byDay: ReadonlyMap<string, DailyRow>, days: readonly string[]): number | null {
  const totals = days.map((d) => byDay.get(d)?.followersCount ?? null).filter((v): v is number => v !== null);
  return totals.length < 2 ? null : totals[totals.length - 1] - totals[0];
}

function followersOf(byDay: ReadonlyMap<string, DailyRow>, days: readonly string[], previousDays: readonly string[]): ReportFollowers {
  const totalAtual = [...days].reverse().map((d) => byDay.get(d)?.followersCount ?? null).find((v) => v !== null) ?? null;
  const byTotal = gainedByTotal(byDay, days);
  if (byTotal !== null) {
    const anterior = gainedByTotal(byDay, previousDays);
    return { ganhos: byTotal, anterior, variacaoPercent: percentChange(byTotal, anterior), fonte: 'total', totalAtual };
  }
  const ganhos = sumKnown(pick(byDay, days, 'newFollowers'));
  const anterior = sumKnown(pick(byDay, previousDays, 'newFollowers'));
  return { ganhos, anterior, variacaoPercent: percentChange(ganhos, anterior), fonte: ganhos === null ? null : 'novos', totalAtual };
}

/** O post de maior alcance entre os do período; empate fica com o mais recente. Sem alcance coletado, nulo. */
export function bestPostOf(posts: readonly MediaPostView[]): ReportBestPost | null {
  let best: { post: MediaPostView; reach: number } | null = null;
  for (const post of posts) {
    const reach = post.ultima?.valores.reach ?? null;
    if (reach === null || reach <= 0) continue;
    if (!best || reach > best.reach || (reach === best.reach && post.publishedAt > best.post.publishedAt)) best = { post, reach };
  }
  if (!best) return null;
  const card = cardOfMedia(best.post);
  const { date, hour } = brDateParts(best.post.publishedAt);
  return {
    id: best.post.id,
    titulo: card.title,
    data: date,
    hora: hour,
    tipo: POST_KIND_LABELS[card.kind],
    alcance: best.reach,
    interacoes: card.interactions,
    link: httpsOrNull(best.post.permalink)
  };
}

function bestTimesOf(audience: AudienceRow | null): ReportBestTimes | null {
  const summary = onlineSummary(audience?.online ?? null);
  if (!audience || !summary) return null;
  const map = heatmapFrom(audience.online);
  const peak = map?.peak ? `${map.peak.dayName} entre ${map.peak.band} e ${Number(map.peak.band.replace('h', '')) + 3}h` : null;
  return { faixa: summary.best, mediaOnline: summary.average, pico: peak, lidoEm: audience.collectedAt.toISOString() };
}

/** Monta o relatório inteiro. Nada aqui chama a Meta nem o banco. */
export function buildReport(input: ReportInput): Report {
  const { tipo, periodo, anterior, conta, rows, audience, media, now } = input;
  const days = dayRange(periodo.fim, periodo.dias);
  const previousDays = dayRange(anterior.fim, anterior.dias);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const current = days.map((d) => byDay.get(d)).filter((r): r is DailyRow => Boolean(r));
  const previousHasRows = previousDays.some((d) => byDay.has(d));

  const inPeriod = (p: ReportPeriod) => media.filter((m) => {
    const day = saoPauloDayOfIso(m.publishedAt);
    return day >= p.inicio && day <= p.fim;
  });
  const posts = inPeriod(periodo);
  const previousPosts = inPeriod(anterior);

  const semDados = current.length === 0 && posts.length === 0;
  const avisos: string[] = [];
  if (!conta.conectada) avisos.push('A conta do Instagram não está conectada: não há números para calcular.');
  else if (conta.estado === 'vencida' || conta.estado === 'revogada') avisos.push(`A conta do Instagram está ${conta.estado}: os números são da última coleta.`);
  const alcance = metricOf(byDay, days, previousDays, 'reach');
  if (!semDados) {
    const missing = days.length - alcance.diasComDado;
    if (missing > 0) avisos.push(`${missing} ${missing === 1 ? 'dia do período está' : 'dias do período estão'} sem dado de alcance da Meta e ${missing === 1 ? 'não entrou' : 'não entraram'} nas somas.`);
    for (const motivo of new Set(current.map((r) => r.motivo).filter((m): m is string => Boolean(m)))) avisos.push(motivo);
  }
  const limit = input.mediaLimit;
  if (limit !== undefined && media.length > 0 && media.length >= limit) {
    const oldest = media.reduce((min, m) => (m.publishedAt < min ? m.publishedAt : min), media[0].publishedAt);
    if (saoPauloDayOfIso(oldest) > periodo.inicio) avisos.push(`O painel guarda os ${limit} posts mais recentes: posts do início deste período podem não estar na contagem.`);
  }

  const withReach = posts.filter((p) => p.ultima?.valores.reach != null).length;
  const publicacoes: ReportPublications | null =
    media.length === 0
      ? null
      : {
          total: posts.length,
          anterior: previousHasRows || previousPosts.length > 0 ? previousPosts.length : null,
          porTipo: (['reel', 'feed', 'carrossel'] as const).map((tipoPost) => ({
            tipo: tipoPost,
            rotulo: POST_KIND_LABELS[tipoPost],
            quantidade: posts.filter((p) => cardOfMedia(p).kind === tipoPost).length
          })),
          semNumeros: posts.length - withReach
        };
  if (publicacoes && publicacoes.semNumeros > 0) {
    avisos.push(`${publicacoes.semNumeros} ${publicacoes.semNumeros === 1 ? 'post do período ainda não tem' : 'posts do período ainda não têm'} número de alcance coletado.`);
  }

  return {
    tipo,
    titulo: reportTitle(tipo, periodo),
    periodo,
    anterior,
    conta,
    geradoEm: now.toISOString(),
    semDados,
    alcance,
    interacoes: metricOf(byDay, days, previousDays, 'totalInteractions'),
    seguidores: followersOf(byDay, days, previousDays),
    melhorPost: bestPostOf(posts),
    publicacoes,
    melhoresHorarios: bestTimesOf(audience),
    dias: days.map((dia) => ({
      dia,
      alcance: byDay.get(dia)?.reach ?? null,
      interacoes: byDay.get(dia)?.totalInteractions ?? null,
      seguidoresNovos: byDay.get(dia)?.newFollowers ?? null
    })),
    diasProvisorios: current.filter((r) => r.provisional).length,
    avisos
  };
}

// ---------------------------------------------------------------- CSV

/** Marca de ordem de bytes UTF-8: o Excel só lê os acentos do arquivo com ela. */
export const CSV_BOM = '﻿';

type Cell = string | number | null;

/**
 * Uma célula do CSV. Número vai puro (decimal com vírgula, como o Excel em português espera) e nulo vira vazio.
 * Texto com ponto e vírgula, aspas ou quebra de linha vai entre aspas, com as aspas dobradas. Texto que começaria uma
 * fórmula (=, +, -, @) ganha um apóstrofo na frente, para a legenda de um post não virar fórmula na planilha.
 */
export function csvCell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value).replace('.', ',') : '';
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const round1 = (n: number | null): number | null => (n === null ? null : Math.round(n * 10) / 10);

/** O CSV do relatório, com os mesmos dados da tela. Ponto e vírgula, BOM, quebra de linha CRLF. */
export function reportToCsv(report: Report): string {
  const rows: Cell[][] = [];
  const add = (...cells: Cell[]) => rows.push(cells);
  add('Relatório', report.titulo);
  add('Tipo', REPORT_TYPE_LABELS[report.tipo]);
  add('Conta', report.conta.username);
  add('Início', report.periodo.inicio);
  add('Fim', report.periodo.fim);
  add('Período anterior', `${report.anterior.inicio} a ${report.anterior.fim}`);
  add('Gerado em', report.geradoEm);
  add('Sem dados neste período', report.semDados ? 'sim' : 'não');
  add();
  add('Indicador', 'Período', 'Período anterior', 'Variação (%)');
  add('Alcance total', report.alcance.total, report.alcance.anterior, round1(report.alcance.variacaoPercent));
  add('Interações', report.interacoes.total, report.interacoes.anterior, round1(report.interacoes.variacaoPercent));
  add('Seguidores ganhos', report.seguidores.ganhos, report.seguidores.anterior, round1(report.seguidores.variacaoPercent));
  add('Total de seguidores', report.seguidores.totalAtual, null, null);
  add('Publicações', report.publicacoes?.total ?? null, report.publicacoes?.anterior ?? null, null);
  for (const t of report.publicacoes?.porTipo ?? []) add(`Publicações: ${t.rotulo}`, t.quantidade, null, null);
  add();
  add('Melhor post', 'Título', 'Data', 'Hora', 'Tipo', 'Alcance', 'Interações', 'Link');
  const best = report.melhorPost;
  add('', best?.titulo ?? null, best?.data ?? null, best?.hora ?? null, best?.tipo ?? null, best?.alcance ?? null, best?.interacoes ?? null, best?.link ?? null);
  add();
  add('Melhores horários', 'Faixa', 'Média online', 'Pico');
  const times = report.melhoresHorarios;
  add('', times?.faixa ?? null, times?.mediaOnline ?? null, times?.pico ?? null);
  add();
  add('Dia', 'Alcance', 'Interações', 'Seguidores novos');
  for (const d of report.dias) add(d.dia, d.alcance, d.interacoes, d.seguidoresNovos);
  return CSV_BOM + rows.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

/** Nome do arquivo do CSV: relatorio-mensal-2026-11-01-a-2026-11-30.csv. */
export function reportFileName(tipo: ReportType, periodo: ReportPeriod): string {
  return `relatorio-${tipo}-${periodo.inicio}-a-${periodo.fim}.csv`;
}
