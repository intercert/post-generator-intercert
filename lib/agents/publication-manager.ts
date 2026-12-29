// Gerente de publicação (primeira versão, sem IA): para um post do calendário que já tem arte, propõe QUANDO publicar.
// Puro: o repositório entra por parâmetro, então os testes rodam sem banco, sem rede e sem Meta. Este arquivo só PROPÕE
// (AD-8): nada aqui aprova, agenda ou publica. Quem agenda é o fluxo de `lib/publishing/schedule.ts`, chamado só quando o
// dono clica em aprovar na caixa de Aprovações (`lib/agents/decide.ts`).
//
// Suposições (veja o diário): sem histórico suficiente o horário padrão é 12h (e 18h se as 12h já passaram); o mapa de
// atividade vale a partir de 5 posts (regra de `lib/activity-view.ts`); faixas antes das 6h nunca são propostas.
import { ApiError } from '@/lib/api-error';
import { BAND_LABELS, WEEKDAY_NAMES, type HeatmapData } from '@/lib/account-view';
import { formatDay, type Slot } from '@/lib/calendar';
import { PLACEHOLDER_IMAGE_PROVIDER, PUBLISHABLE_FORMATS, UNPUBLISHABLE_FORMAT, isStoryFormat } from '@/lib/publishing/constants';
import type { StoredAccount } from '@/lib/publishing/instagram-account';
import { blockedMessage, usableAccount } from '@/lib/publishing/publish';
import type { PublicationEstado } from '@/lib/publishing/types';
import { addDays, formatQuando, instantOf, isoSaoPaulo, readPlan, saoPauloDay, weekdayIndex, type PublicationPlan } from '@/lib/agents/publication-plan';

/** O agendador do painel exige 5 minutos; o Gerente propõe com folga para o dono ter tempo de confirmar. */
export const MIN_LEAD_MS = 15 * 60 * 1000;
/** `schedule.ts` aceita até 366 dias à frente; o plano fica um pouco antes disso. */
export const MAX_AHEAD_DAYS = 360;
/** Horário padrão sem histórico, e o de reserva quando o primeiro já passou no dia. */
export const DEFAULT_HOURS = [12, 18] as const;
/** Faixas de 3 horas que começam antes disto não são propostas (ninguém quer um post agendado às 3h). */
export const EARLIEST_HOUR = 6;

const BAND_HOURS = 3;

export type BlockCode = 'sem_arte' | 'foto_padrao' | 'formato' | 'sem_conta' | 'conta_vencida' | 'ja_agendado' | 'ja_publicado' | 'data_longe';

/** Por que ainda não dá para planejar, e para onde ir para resolver. */
export interface PlanBlock {
  codigo: BlockCode;
  mensagem: string;
  caminho: { rotulo: string; href: string } | null;
}

export type PlanResult = { ok: true; plano: PublicationPlan } | { ok: false; bloqueio: PlanBlock };

/** O que o Gerente precisa saber do post. A imagem em si não sai do banco. */
export interface PostInfo {
  formatId: string;
  imageProvider: string;
  hasImage: boolean;
}

export interface PlanRepo {
  postInfo(workspaceId: string, date: string, slot: Slot): Promise<PostInfo | null>;
  /** Estado da publicação que impede outra (`publicando`, `publicada` ou `agendada`), ou null. */
  blocking(workspaceId: string, date: string, slot: Slot): Promise<PublicationEstado | null>;
  /** A conta do Instagram da empresa. O token nunca é lido aqui. */
  account(workspaceId: string): Promise<StoredAccount | null>;
  /** O mapa de atividade (7x8), ou null quando a conta tem posts de menos. */
  activity(workspaceId: string): Promise<HeatmapData | null>;
}

// ---------------------------------------------------------------------------------------------------------------------
// O horário
// ---------------------------------------------------------------------------------------------------------------------

type Source = 'dia' | 'geral' | 'padrao';

interface Ranked {
  hours: number[];
  source: Source;
  /** A faixa mais ativa (ou o primeiro horário padrão) do dia, para saber se a escolhida foi a melhor. */
  band: string | null;
}

/** Os horários do dia, do melhor para o pior. Só faixas a partir de `EARLIEST_HOUR` e com alguma atividade. */
function rankedHours(day: string, heatmap: HeatmapData | null): Ranked {
  const bands = BAND_LABELS.map((_, b) => b).filter((b) => b * BAND_HOURS >= EARLIEST_HOUR);
  if (heatmap && heatmap.peak && heatmap.values.length === 7) {
    const row = heatmap.values[weekdayIndex(day)] ?? [];
    const byDay = bands.filter((b) => (row[b] ?? 0) > 0).sort((a, b) => row[b] - row[a] || a - b);
    if (byDay.length > 0) return { hours: byDay.map((b) => b * BAND_HOURS), source: 'dia', band: BAND_LABELS[byDay[0]] };
    const total = (b: number) => heatmap.values.reduce((sum, r) => sum + (r[b] ?? 0), 0);
    const overall = bands.filter((b) => total(b) > 0).sort((a, b) => total(b) - total(a) || a - b);
    if (overall.length > 0) return { hours: overall.map((b) => b * BAND_HOURS), source: 'geral', band: BAND_LABELS[overall[0]] };
  }
  return { hours: [...DEFAULT_HOURS], source: 'padrao', band: null };
}

const hourLabel = (hour: number) => `${hour}h`;

export interface ProposeArgs {
  /** O dia do post no calendário. */
  date: string;
  slot: Slot;
  now: Date;
  heatmap: HeatmapData | null;
}

/**
 * O horário proposto. Parte do dia do post (ou de hoje, se ele já passou) e escolhe a melhor faixa que ainda dá, com pelo
 * menos 15 minutos de antecedência; se nenhuma do dia dá, vai para o dia seguinte. Devolve null quando o dia fica longe
 * demais para o agendador.
 */
export function proposeTime({ date, slot, now, heatmap }: ProposeArgs): PublicationPlan | null {
  const today = saoPauloDay(now);
  if (date > addDays(today, MAX_AHEAD_DAYS)) return null;
  const earliest = now.getTime() + MIN_LEAD_MS;
  const start = date < today ? today : date;

  for (let offset = 0; offset < 3; offset++) {
    const day = addDays(start, offset);
    const ranked = rankedHours(day, heatmap);
    const hour = ranked.hours.find((h) => instantOf(day, h).getTime() >= earliest);
    if (hour === undefined) continue;
    const bestMissed = hour !== ranked.hours[0];
    return {
      date,
      slot,
      quando: isoSaoPaulo(day, hour),
      motivo: motivoOf({ day, hour, ranked, postDate: date, today, bestMissed })
    };
  }
  return null;
}

function motivoOf(a: { day: string; hour: number; ranked: Ranked; postDate: string; today: string; bestMissed: boolean }): string {
  const { day, hour, ranked, postDate, today, bestMissed } = a;
  const weekday = WEEKDAY_NAMES[weekdayIndex(day)];
  let base: string;
  if (ranked.source === 'padrao') {
    base = `Sem histórico suficiente da conta para achar o melhor horário, então usei o horário padrão das ${hourLabel(hour)}`;
  } else if (ranked.source === 'dia') {
    base = `Nos seus posts recentes, ${weekday} rende mais interação por volta das ${hourLabel(hour)}`;
  } else {
    base = `Seus posts recentes rendem mais por volta das ${hourLabel(hour)}, mesmo sem histórico de ${weekday}`;
  }
  if (postDate < today) return `${base}; o dia do post já passou, então a publicação vai para ${formatDay(day)}.`;
  if (day !== postDate) return `${base}; o horário de ${formatDay(postDate)} já passou, então a publicação vai para ${formatDay(day)}.`;
  if (bestMissed) return `${base}; a faixa mais ativa de hoje já passou.`;
  return `${base}.`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Bloqueios e o plano
// ---------------------------------------------------------------------------------------------------------------------

const artHref = (date: string, slot: Slot) => `/?data=${date}&pos=${slot}`;

function block(codigo: BlockCode, mensagem: string, caminho: PlanBlock['caminho']): PlanResult {
  return { ok: false, bloqueio: { codigo, mensagem, caminho } };
}

export interface PlanDeps {
  repo: PlanRepo;
  now?: () => Date;
}

/**
 * Confere o que o fluxo de publicar exige (arte, formato, conta conectada, post ainda não agendado) e, estando tudo certo,
 * propõe o horário. Não grava nada e não fala com a Meta.
 */
export async function planPublication(deps: PlanDeps, workspaceId: string, date: string, slot: Slot): Promise<PlanResult> {
  const post = await deps.repo.postInfo(workspaceId, date, slot);
  if (!post || !post.hasImage) {
    return block('sem_arte', 'Falta a arte. Gere o post deste dia antes de pedir o plano de publicação.', { rotulo: 'Gerar a arte', href: artHref(date, slot) });
  }
  if (post.imageProvider === PLACEHOLDER_IMAGE_PROVIDER) {
    return block('foto_padrao', 'A imagem deste post é a foto padrão antiga. Gere a arte de novo antes de publicar.', { rotulo: 'Gerar a arte de novo', href: artHref(date, slot) });
  }
  if (!PUBLISHABLE_FORMATS.includes(post.formatId)) {
    return block('formato', UNPUBLISHABLE_FORMAT, null);
  }

  const account = await deps.repo.account(workspaceId);
  try {
    usableAccount(account);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const caminho = { rotulo: 'Abrir o Instagram', href: '/instagram' };
    return account
      ? block('conta_vencida', error.message, caminho)
      : block('sem_conta', 'Conecte o Instagram para publicar (Ajustes > Instagram).', { rotulo: 'Conectar o Instagram', href: '/instagram' });
  }

  const blocked = await deps.repo.blocking(workspaceId, date, slot);
  if (blocked) return block(blocked === 'agendada' ? 'ja_agendado' : 'ja_publicado', blockedMessage(blocked), null);

  const now = (deps.now ?? (() => new Date()))();
  const plano = proposeTime({ date, slot, now, heatmap: await deps.repo.activity(workspaceId) });
  if (!plano) return block('data_longe', 'O dia deste post está longe demais para agendar. Escolha uma data dentro de um ano.', null);
  return { ok: true, plano: isStoryFormat(post.formatId) ? { ...plano, story: true } : plano };
}

// ---------------------------------------------------------------------------------------------------------------------
// A tarefa `publicacao`
// ---------------------------------------------------------------------------------------------------------------------

export type { PublicationPlan };

export const PUBLICATION_AGENT = 'gerente-de-publicacao' as const;
export const PUBLICATION_KIND = 'publicacao' as const;

/** Um plano esperando o dono, como o repositório o devolve. */
export interface WaitingPlan {
  id: string;
  output: unknown;
  createdAt: Date;
}

export interface PlanTaskRepo {
  /** Os planos `aguardando_aprovacao` da empresa (agente e tipo da publicação). */
  waiting(workspaceId: string): Promise<WaitingPlan[]>;
  /** Cria a tarefa SEMPRE em `aguardando_aprovacao`; nunca decide nem agenda. */
  create(workspaceId: string, data: { titulo: string; input: { date: string; slot: Slot }; output: PublicationPlan }): Promise<{ id: string; createdAt: Date }>;
}

/** O plano de um post como a tela o recebe. Nunca traz token, chave nem a imagem. */
export interface PlanView extends PublicationPlan {
  tarefaId: string;
  quandoTexto: string;
  criadoEm: string;
}

function viewOf(id: string, createdAt: Date, plan: PublicationPlan): PlanView {
  return { tarefaId: id, ...plan, quandoTexto: formatQuando(plan.quando), criadoEm: createdAt.toISOString() };
}

export const planTitle = (date: string, slot: Slot, story = false): string => `Publicar o ${story ? 'story' : 'post'} de ${formatDay(date)}${slot > 1 ? ` (${slot}º do dia)` : ''}`;

/** O plano que já espera o dono para este post, ou null. */
export async function findWaitingPlan(tasks: PlanTaskRepo, workspaceId: string, date: string, slot: Slot): Promise<PlanView | null> {
  for (const row of await tasks.waiting(workspaceId)) {
    const plan = readPlan(row.output);
    if (plan && plan.date === date && plan.slot === slot) return viewOf(row.id, row.createdAt, plan);
  }
  return null;
}

/**
 * Pede o plano: confere o post, propõe o horário e grava UMA tarefa aguardando o dono. Um plano por post (409 se já há).
 * Quando algo impede, devolve o bloqueio e não grava nada. Nunca agenda nem publica.
 */
export async function requestPlan(deps: PlanDeps & { tasks: PlanTaskRepo }, workspaceId: string, date: string, slot: Slot): Promise<{ ok: true; plano: PlanView } | { ok: false; bloqueio: PlanBlock }> {
  if (await findWaitingPlan(deps.tasks, workspaceId, date, slot)) {
    throw new ApiError('Já existe um plano de publicação deste post esperando você. Abra as Aprovações para decidir.', 409);
  }
  const result = await planPublication(deps, workspaceId, date, slot);
  if (!result.ok) return result;
  const saved = await deps.tasks.create(workspaceId, { titulo: planTitle(date, slot, result.plano.story), input: { date, slot }, output: result.plano });
  return { ok: true, plano: viewOf(saved.id, saved.createdAt, result.plano) };
}

/** O que `GET` devolve: o plano que espera o dono, ou o bloqueio que impede de pedir um (os dois podem ser null). */
export async function lookupPlan(deps: PlanDeps & { tasks: PlanTaskRepo }, workspaceId: string, date: string, slot: Slot): Promise<{ plano: PlanView | null; bloqueio: PlanBlock | null }> {
  const waiting = await findWaitingPlan(deps.tasks, workspaceId, date, slot);
  if (waiting) return { plano: waiting, bloqueio: null };
  const result = await planPublication(deps, workspaceId, date, slot);
  return { plano: null, bloqueio: result.ok ? null : result.bloqueio };
}
