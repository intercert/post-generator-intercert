// A visão da Equipe: funções puras que juntam o que já foi lido do banco (uso de IA, tarefas, sugestões e configurações dos
// agentes) em um cartão por agente do `ROSTER`. Sem banco, sem Next e sem rede; `now` entra por parâmetro. O custo de um
// agente é a soma de `AiUsage` das tarefas de IA dele (`agentOfAiTask`); nada é inventado: sem custo estimado vira `null`
// ("Sem dado") e poucas decisões viram "Poucos dados" em vez de uma taxa enganosa.
import { agentOfAiTask, agentInfo, ROSTER, type AgentId, type AgentInfo } from '@/lib/agents/roster';
import { TASK_STATES, type AutonomyLevel, type TaskKind, type TaskState, type TaskView } from '@/lib/agents/task-types';
import { parseAutonomy } from '@/lib/agents/autonomy';
import type { AiTask } from '@/lib/ai/usage';
import { periodStart, summarizeUsage, TASK_LABELS, PROVIDER_NAMES, type UsageDay, type UsagePeriod, type UsageRow } from '@/lib/ai/usage-view';

/** Menos decisões do dono que isto e a taxa de recusa não diz nada. */
export const MIN_DECIDED_FOR_RATE = 5;

/** Uma tarefa de agente, só o que a visão precisa. */
export interface TeamTaskRow {
  agent: string;
  estado: string;
  createdAt: Date | string;
}

/** Uma sugestão de agente (hoje só a pauta do Estrategista). */
export interface TeamSuggestionRow {
  agent: string;
  status: string;
  createdAt: Date | string;
}

/** A configuração de um agente (sem linha = pedir sempre e rodar sozinho). */
export interface TeamSettingRow {
  agent: string;
  autonomia: string;
  ativo: boolean;
}

export interface SuggestionCounts {
  sugeridas: number;
  aprovadas: number;
  recusadas: number;
  /** Ainda esperando o dono. */
  aguardando: number;
}

export interface AgentCard {
  id: AgentId;
  nome: string;
  papel: string;
  descricao: string;
  situacao: AgentInfo['situacao'];
  autonomia: AutonomyLevel;
  /** O agente roda sozinho quando cabe (`AgentSetting.ativo`); desligado, só quando o dono pede. */
  rodaSozinho: boolean;
  calls: number;
  failures: number;
  /** Custo estimado do período em micro-dólares; null quando nenhuma chamada tem custo ("Sem dado"). */
  costMicroUsd: number | null;
  tasks: Record<TaskState, number>;
  tasksTotal: number;
  approved: number;
  refused: number;
  /** Aprovadas + recusadas: as decisões do dono sobre o trabalho do agente. */
  decided: number;
  /** Recusadas / decididas, em %, com uma casa; null com menos de `MIN_DECIDED_FOR_RATE` decididas ("Poucos dados"). */
  refusalRate: number | null;
  /** Só o Estrategista tem sugestões; para os demais é null. */
  suggestions: SuggestionCounts | null;
  /** O último sinal de trabalho (chamada de IA, tarefa ou sugestão), em ISO; null se não houve. */
  lastActivityAt: string | null;
}

export interface TeamTotals {
  calls: number;
  failures: number;
  costMicroUsd: number | null;
  tasksTotal: number;
  approved: number;
  refused: number;
  decided: number;
  refusalRate: number | null;
  lastActivityAt: string | null;
}

export interface TeamView {
  period: UsagePeriod;
  agents: AgentCard[];
  totals: TeamTotals;
  /** O agente de maior custo estimado do período; null se ninguém tem custo. */
  mostExpensive: { agent: AgentId; costMicroUsd: number } | null;
  /** O agente com a maior taxa de recusa (acima de zero, com decisões suficientes); null se não há. */
  mostRefused: { agent: AgentId; refusalRate: number } | null;
}

const toTime = (value: Date | string): number => new Date(value).getTime();

function inPeriod(value: Date | string, start: number, end: number): boolean {
  const t = toTime(value);
  return Number.isFinite(t) && t >= start && t <= end;
}

/** Recusadas / decididas em %, uma casa; null com poucas decisões. */
export function refusalRate(refused: number, decided: number): number | null {
  if (decided < MIN_DECIDED_FOR_RATE) return null;
  return Math.round((refused / decided) * 1000) / 10;
}

const emptyTasks = (): Record<TaskState, number> => ({ pendente: 0, em_andamento: 0, aguardando_aprovacao: 0, aprovada: 0, recusada: 0, falhou: 0 });
const isTaskStateValue = (v: string): v is TaskState => (TASK_STATES as readonly string[]).includes(v);

interface AgentAcc {
  calls: number;
  failures: number;
  withCost: number;
  costMicro: number;
  tasks: Record<TaskState, number>;
  suggestions: SuggestionCounts;
  last: number;
}

const emptyAcc = (): AgentAcc => ({
  calls: 0,
  failures: 0,
  withCost: 0,
  costMicro: 0,
  tasks: emptyTasks(),
  suggestions: { sugeridas: 0, aprovadas: 0, recusadas: 0, aguardando: 0 },
  last: Number.NEGATIVE_INFINITY
});

const iso = (t: number): string | null => (Number.isFinite(t) ? new Date(t).toISOString() : null);

/** Monta a visão da equipe do período. Linhas fora do período, de agente desconhecido ou de tarefa de IA sem dono são ignoradas. */
export function buildTeamView(input: {
  period: UsagePeriod;
  now: Date;
  usage: readonly UsageRow[];
  tasks: readonly TeamTaskRow[];
  suggestions: readonly TeamSuggestionRow[];
  settings: readonly TeamSettingRow[];
}): TeamView {
  const { period, now } = input;
  const start = periodStart(period, now).getTime();
  const end = now.getTime();
  const accs = new Map<AgentId, AgentAcc>(ROSTER.map((a) => [a.id, emptyAcc()]));

  for (const row of input.usage) {
    if (!inPeriod(row.createdAt, start, end)) continue;
    const agent = agentOfAiTask(row.task as AiTask);
    const acc = agent ? accs.get(agent) : undefined;
    if (!acc) continue;
    acc.calls += 1;
    if (!row.ok) acc.failures += 1;
    if (row.costMicroUsd !== null) {
      acc.withCost += 1;
      acc.costMicro += row.costMicroUsd;
    }
    acc.last = Math.max(acc.last, toTime(row.createdAt));
  }

  for (const row of input.tasks) {
    const acc = accs.get(row.agent as AgentId);
    if (!acc || !isTaskStateValue(row.estado) || !inPeriod(row.createdAt, start, end)) continue;
    acc.tasks[row.estado] += 1;
    acc.last = Math.max(acc.last, toTime(row.createdAt));
  }

  for (const row of input.suggestions) {
    const acc = accs.get(row.agent as AgentId);
    if (!acc || !inPeriod(row.createdAt, start, end)) continue;
    const s = acc.suggestions;
    s.sugeridas += 1;
    if (row.status === 'aprovada') s.aprovadas += 1;
    else if (row.status === 'recusada') s.recusadas += 1;
    else s.aguardando += 1;
    acc.last = Math.max(acc.last, toTime(row.createdAt));
  }

  const settings = new Map(input.settings.map((s) => [s.agent, s]));
  const agents: AgentCard[] = ROSTER.map((info) => {
    const acc = accs.get(info.id) as AgentAcc;
    const setting = settings.get(info.id);
    const hasSuggestions = info.id === 'estrategista';
    // As sugestões aprovadas e recusadas também são decisões do dono sobre o trabalho do Estrategista
    const approved = acc.tasks.aprovada + (hasSuggestions ? acc.suggestions.aprovadas : 0);
    const refused = acc.tasks.recusada + (hasSuggestions ? acc.suggestions.recusadas : 0);
    const decided = approved + refused;
    return {
      id: info.id,
      nome: info.nome,
      papel: info.papel,
      descricao: info.descricao,
      situacao: info.situacao,
      autonomia: parseAutonomy(setting?.autonomia),
      rodaSozinho: setting?.ativo ?? true,
      calls: acc.calls,
      failures: acc.failures,
      costMicroUsd: acc.withCost > 0 ? acc.costMicro : null,
      tasks: acc.tasks,
      tasksTotal: TASK_STATES.reduce((sum, s) => sum + acc.tasks[s], 0),
      approved,
      refused,
      decided,
      refusalRate: refusalRate(refused, decided),
      suggestions: hasSuggestions ? acc.suggestions : null,
      lastActivityAt: iso(acc.last)
    };
  });

  const sum = (pick: (a: AgentCard) => number): number => agents.reduce((total, a) => total + pick(a), 0);
  const withCost = agents.filter((a) => a.costMicroUsd !== null);
  const approved = sum((a) => a.approved);
  const refused = sum((a) => a.refused);
  const decided = approved + refused;
  const last = Math.max(Number.NEGATIVE_INFINITY, ...agents.map((a) => (a.lastActivityAt ? toTime(a.lastActivityAt) : Number.NEGATIVE_INFINITY)));

  const priciest = [...withCost].sort((a, b) => (b.costMicroUsd as number) - (a.costMicroUsd as number))[0];
  const refusedMost = agents
    .filter((a) => a.refusalRate !== null && a.refusalRate > 0)
    .sort((a, b) => (b.refusalRate as number) - (a.refusalRate as number) || b.decided - a.decided)[0];

  return {
    period,
    agents,
    totals: {
      calls: sum((a) => a.calls),
      failures: sum((a) => a.failures),
      costMicroUsd: withCost.length > 0 ? withCost.reduce((total, a) => total + (a.costMicroUsd as number), 0) : null,
      tasksTotal: sum((a) => a.tasksTotal),
      approved,
      refused,
      decided,
      refusalRate: refusalRate(refused, decided),
      lastActivityAt: iso(last)
    },
    mostExpensive: priciest && (priciest.costMicroUsd as number) > 0 ? { agent: priciest.id, costMicroUsd: priciest.costMicroUsd as number } : null,
    mostRefused: refusedMost ? { agent: refusedMost.id, refusalRate: refusedMost.refusalRate as number } : null
  };
}

// ---- detalhe de um agente ----

/** Uma tarefa como vem do banco, para o detalhe. */
export interface TeamTaskDetailRow {
  id: string;
  requestId: string | null;
  agent: string;
  kind: string;
  titulo: string;
  estado: string;
  nota: string | null;
  createdAt: Date | string;
  decididaEm: Date | string | null;
}

export interface AgentErrorView {
  /** `ia`: chamada de IA que falhou; `tarefa`: tarefa que terminou como "falhou". */
  origem: 'ia' | 'tarefa';
  at: string;
  /** Uma frase curta, sem segredo. */
  mensagem: string;
}

export interface AgentDetail {
  period: UsagePeriod;
  agent: AgentCard;
  /** As tarefas mais recentes do agente (sem o `output`, que pode ser grande). */
  recentTasks: TaskView[];
  recentErrors: AgentErrorView[];
  /** Custo por dia, um item por dia do período (dias sem chamada valem 0). */
  costByDay: UsageDay[];
}

export const MAX_RECENT_TASKS = 10;
export const MAX_RECENT_ERRORS = 8;
const MAX_MESSAGE_CHARS = 160;

/** Texto curto e seguro para mostrar: tira chaves e códigos longos, junta espaços e corta. Nunca devolve segredo. */
export function shortMessage(text: string | null | undefined, max = MAX_MESSAGE_CHARS): string {
  const cleaned = (text ?? '')
    .replace(/\b(?:sk|pk|rk|ant|gem|AIza)[-_][A-Za-z0-9_-]{8,}/g, '[chave removida]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [removido]')
    .replace(/\b(api[_-]?key|token|secret|senha|password)\b\s*[:=]\s*\S+/gi, '$1: [removido]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[removido]')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1).trimEnd()}…` : cleaned;
}

const isoOf = (value: Date | string): string => new Date(value).toISOString();

export function toTaskView(row: TeamTaskDetailRow): TaskView {
  return {
    id: row.id,
    requestId: row.requestId,
    agent: row.agent as AgentId,
    kind: row.kind as TaskKind,
    titulo: row.titulo,
    estado: row.estado as TaskState,
    output: null,
    nota: row.nota === null ? null : shortMessage(row.nota, 300),
    createdAt: isoOf(row.createdAt),
    decididaEm: row.decididaEm === null ? null : isoOf(row.decididaEm)
  };
}

/** O detalhe de um agente: o cartão do período, as últimas tarefas e erros e o custo por dia. */
export function buildAgentDetail(input: {
  agent: AgentId;
  period: UsagePeriod;
  now: Date;
  usage: readonly UsageRow[];
  suggestions: readonly TeamSuggestionRow[];
  settings: readonly TeamSettingRow[];
  /** As tarefas do agente, em qualquer ordem; o detalhe fica com as mais recentes do período. */
  taskDetails: readonly TeamTaskDetailRow[];
}): AgentDetail {
  const { agent, period, now } = input;
  const view = buildTeamView({ ...input, tasks: input.taskDetails });
  const card = view.agents.find((a) => a.id === agent) as AgentCard;
  const start = periodStart(period, now).getTime();
  const end = now.getTime();
  const own = agentInfo(agent).tarefasIa as readonly string[];

  const ownUsage = input.usage.filter((r) => own.includes(r.task) && inPeriod(r.createdAt, start, end));
  const costByDay = summarizeUsage(ownUsage, { period, now, limitUsd: null }).byDay;

  const ownTasks = input.taskDetails.filter((t) => t.agent === agent && inPeriod(t.createdAt, start, end));
  const recentTasks = [...ownTasks].sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt)).slice(0, MAX_RECENT_TASKS).map(toTaskView);

  const errors: AgentErrorView[] = [
    ...ownUsage
      .filter((r) => !r.ok)
      .map((r): AgentErrorView => ({ origem: 'ia', at: isoOf(r.createdAt), mensagem: `${TASK_LABELS[r.task] ?? r.task}: a chamada à ${PROVIDER_NAMES[r.provider] ?? r.provider} falhou.` })),
    ...ownTasks
      .filter((t) => t.estado === 'falhou')
      .map((t): AgentErrorView => ({ origem: 'tarefa', at: isoOf(t.createdAt), mensagem: `${shortMessage(t.titulo, 80)}: ${shortMessage(t.nota, MAX_MESSAGE_CHARS) || 'a tarefa falhou.'}` }))
  ];
  errors.sort((a, b) => toTime(b.at) - toTime(a.at));

  return { period, agent: card, recentTasks, recentErrors: errors.slice(0, MAX_RECENT_ERRORS), costByDay };
}
