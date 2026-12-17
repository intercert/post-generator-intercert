// A agenda do funil no Calendário: onde cada peça do funil cai no calendário a partir do dia em que o funil começa.
// Só MOSTRA o plano (AD-8): nenhuma peça vira post, é agendada nem publicada aqui; o dono continua criando os posts
// pelo fluxo de hoje. Tudo por empresa (INV-3): o repositório recebe sempre o `workspaceId`.
//
// Regra do dia: a peça de "dia N" cai em `inicio + (N - 1)`. Funil sem início (ou com início ilegível) não entra no
// calendário e vai para a lista "Defina quando começa". Só funil `aprovado` aparece; rascunho e arquivado ficam de fora.
// "Atrasado" é só isto: o dia da peça já passou, ela é um post do Instagram e ainda não há post ligado a ela. Nada é
// inventado: sem `hoje` (injetado, nunca o relógio do servidor) ninguém fica atrasado.
//
// Sem Prisma, Next nem rede: o navegador usa os tipos e `isMonthKey`; o servidor, o resto. Funções de data são as de
// `lib/calendar.ts` (YYYY-MM-DD, dias de calendário sem hora, então não há virada de horário de verão para errar).
import { ApiError } from '@/lib/api-error';
import { isValidDate, parseISO, toISO } from '@/lib/calendar';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import { isFunnelId } from '@/lib/agents/funnel-task';
import { isInstagramPiece, type FunnelPieceView, type FunnelStage, type FunnelView, type PieceKind } from '@/lib/agents/funnel-types';

/** Um dia do calendário em que uma peça de um funil está planejada. */
export interface AgendaItem {
  funnelId: string;
  funnelTitulo: string;
  pieceId: string;
  etapa: FunnelStage;
  tipo: PieceKind;
  titulo: string;
  cta: string;
  /** "Dia N" da peça dentro do funil (1 é o dia do início). */
  dia: number;
  /** O dia do calendário (YYYY-MM-DD): início + (dia − 1). */
  date: string;
  /** A peça já foi enviada à agência (virou pedido). Só peças do Instagram têm pedido. */
  enviada: boolean;
  /** O post do calendário ligado à peça (dia e posição), ou nulo se ainda não há. */
  postDate: string | null;
  postSlot: number | null;
  /** Há post ligado à peça. */
  ligado: boolean;
  /** O dia já passou e a peça (um post do Instagram) ainda não tem post ligado. */
  atrasado: boolean;
}

/** Um funil aprovado que ainda não tem dia de início. */
export interface AgendaSemInicio {
  id: string;
  titulo: string;
}

export interface Agenda {
  /** Os itens do mês, em ordem de dia (e, no mesmo dia, a ordem das peças no funil). */
  itens: AgendaItem[];
  semInicio: AgendaSemInicio[];
}

const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-12" é um mês válido. */
export const isMonthKey = (value: unknown): value is string => typeof value === 'string' && MONTH_KEY.test(value);

/** Os anos que um início aceita (barra erro de digitação, como 0202 ou 20260). */
export const START_YEARS = { min: 2000, max: 2100 } as const;

/** Soma `days` dias a um dia YYYY-MM-DD; vazio se a data não é válida. Em UTC: dia de calendário não tem hora. */
export function addDays(date: string, days: number): string {
  const p = parseISO(date);
  if (!p) return '';
  const d = new Date(Date.UTC(p.year, p.month, p.day + days));
  return toISO(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** O dia do calendário de uma peça: `inicio + (dia − 1)`; vazio se o início ou o dia não servem. */
export function pieceDate(inicio: string, dia: number): string {
  if (!Number.isInteger(dia) || dia < 1) return '';
  return addDays(inicio, dia - 1);
}

function itemOf(funnel: FunnelView, piece: FunnelPieceView, date: string, hoje: string): AgendaItem {
  const ligado = piece.postDate !== null;
  return {
    funnelId: funnel.id,
    funnelTitulo: funnel.titulo,
    pieceId: piece.id,
    etapa: piece.etapa,
    tipo: piece.tipo,
    titulo: piece.titulo,
    cta: piece.cta,
    dia: piece.dia,
    date,
    enviada: piece.requestId !== null,
    postDate: piece.postDate,
    postSlot: piece.postSlot,
    ligado,
    // Isca, mensagem e página não viram post do calendário: nunca ficam "atrasadas" por falta de post
    atrasado: isValidDate(hoje) && isInstagramPiece(piece.tipo) && !ligado && date < hoje
  };
}

/**
 * A agenda do mês `mes` (YYYY-MM): as peças dos funis aprovados com início cujo dia cai nesse mês, e os aprovados sem início.
 * `hoje` (YYYY-MM-DD) vem de quem chama (o fuso do dono), nunca do relógio do servidor.
 */
export function agendaDoMes(funis: readonly FunnelView[], mes: string, hoje: string): Agenda {
  if (!isMonthKey(mes)) return { itens: [], semInicio: [] };
  const itens: AgendaItem[] = [];
  const semInicio: AgendaSemInicio[] = [];
  for (const funnel of funis) {
    if (funnel.estado !== 'aprovado') continue;
    if (funnel.inicio === null || !isValidDate(funnel.inicio)) {
      semInicio.push({ id: funnel.id, titulo: funnel.titulo });
      continue;
    }
    for (const piece of funnel.pecas) {
      const date = pieceDate(funnel.inicio, piece.dia);
      if (date.startsWith(`${mes}-`)) itens.push(itemOf(funnel, piece, date, hoje));
    }
  }
  // Ordem estável: o dia primeiro; no mesmo dia, a ordem em que os funis e as peças chegaram
  itens.sort((a, b) => a.date.localeCompare(b.date));
  return { itens, semInicio };
}

/** O que a agenda lê do repositório (o funil inteiro, com as peças, só dos aprovados). */
export type AgendaRepo = Pick<FunnelRepo, 'list' | 'find'>;

/** Lê os funis aprovados da empresa e monta a agenda do mês. Funil de outra empresa nunca aparece (INV-3). */
export async function loadAgenda(repo: AgendaRepo, workspaceId: string, mes: string, hoje: string): Promise<Agenda> {
  const lista = await repo.list(workspaceId);
  const aprovados = lista.filter((f) => f.estado === 'aprovado');
  const funis = (await Promise.all(aprovados.map((f) => repo.find(workspaceId, f.id)))).filter((f): f is FunnelView => f !== null);
  return agendaDoMes(funis, mes, hoje);
}

/** O início que o corpo do PUT traz: um dia válido (YYYY-MM-DD) ou `null` para limpar. */
export function parseStart(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !isValidDate(value)) throw new ApiError('Escolha um dia de início válido (AAAA-MM-DD).', 400);
  const year = Number(value.slice(0, 4));
  if (year < START_YEARS.min || year > START_YEARS.max) throw new ApiError(`Escolha um ano entre ${START_YEARS.min} e ${START_YEARS.max}.`, 400);
  return value;
}

/** Define (ou limpa) o dia de início do funil. Funil de outra empresa ou que não existe: 404; arquivado: 409. Só grava o início (AD-8). */
export async function setFunnelStart(repo: Pick<FunnelRepo, 'find' | 'setStart'>, workspaceId: string, id: unknown, inicio: unknown): Promise<FunnelView> {
  if (!isFunnelId(id)) throw new ApiError('Funil não encontrado.', 404);
  const start = parseStart(inicio);
  const funnel = await repo.find(workspaceId, id);
  if (!funnel) throw new ApiError('Funil não encontrado.', 404);
  if (funnel.estado === 'arquivado') throw new ApiError('Este funil está arquivado. Não dá para mudar o início.', 409);
  const updated = await repo.setStart(workspaceId, id, start);
  if (!updated) throw new ApiError('Funil não encontrado.', 404);
  return updated;
}
