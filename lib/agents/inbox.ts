// A caixa de Aprovações: junta numa lista só tudo o que os agentes produziram e espera o dono (AD-8). Duas origens: as
// tarefas em `aguardando_aprovacao` (`AgentTask`) e as sugestões `sugerida` do Estrategista (`AgentSuggestion`). Puro:
// as linhas entram por parâmetro e saem itens prontos para a tela, mais novos primeiro.
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import { agentInfo, isAgentId, ROSTER, type AgentId } from '@/lib/agents/roster';
import { presentSuggestion, presentTask, TASK_KIND_LABEL, type InboxContent, type InboxEditable } from '@/lib/agents/inbox-view';
import { toView, type SuggestionRow } from '@/lib/agents/suggestions';
import { TASK_KINDS, type TaskKind, type TaskState } from '@/lib/agents/task-types';

export type InboxOrigin = 'tarefa' | 'sugestao';
export const INBOX_ORIGINS: readonly InboxOrigin[] = ['tarefa', 'sugestao'];

/** Uma tarefa como o banco a guarda (só o que a caixa e a decisão leem). */
export interface TaskRow {
  id: string;
  workspaceId: string;
  requestId: string | null;
  agent: string;
  kind: string;
  titulo: string;
  output: unknown;
  estado: TaskState;
  nota: string | null;
  decididaEm: Date | null;
  createdAt: Date;
}

export interface InboxItem {
  /** Estável e com a origem: `tarefa:<id>` ou `sugestao:<id>`. É o que as rotas recebem. */
  id: string;
  origem: InboxOrigin;
  agente: AgentId;
  agenteNome: string;
  /** Uma sugestão do Estrategista é sempre uma `pauta`. */
  tipo: TaskKind;
  tipoRotulo: string;
  titulo: string;
  /** Duas linhas no máximo, para o cartão. */
  resumo: string;
  conteudo: InboxContent;
  /** O que o dono pode ajustar antes de aprovar; null quando o item só se aprova ou recusa como está. */
  editavel: InboxEditable | null;
  /** ISO 8601. */
  criadoEm: string;
  /** 'Abrir no Criar post', quando já há para onde ir (as sugestões só ganham o endereço depois de aprovadas). */
  href: string | null;
  /** O link enviado ao cliente (arte e post): estado e resposta. Só informa o dono; não aprova nada (AD-8). */
  cliente?: ClientLinkStatus | null;
}

export interface InboxRef {
  origem: InboxOrigin;
  id: string;
}

export const itemId = (origem: InboxOrigin, id: string): string => `${origem}:${id}`;

/** Lê `tarefa:abc` ou `sugestao:abc`; null para qualquer outra coisa. */
export function parseItemId(value: unknown): InboxRef | null {
  if (typeof value !== 'string') return null;
  const m = /^(tarefa|sugestao):([A-Za-z0-9_-]{1,60})$/.exec(value);
  return m ? { origem: m[1] as InboxOrigin, id: m[2] } : null;
}

export const isTaskKind = (v: unknown): v is TaskKind => typeof v === 'string' && (TASK_KINDS as readonly string[]).includes(v);

/** A tarefa vira item; null se o agente ou o tipo não são os que o app conhece (não há como mostrar). */
export function taskToItem(row: TaskRow): InboxItem | null {
  if (!isAgentId(row.agent) || !isTaskKind(row.kind)) return null;
  const view = presentTask(row.kind, row.titulo, row.output);
  return {
    id: itemId('tarefa', row.id),
    origem: 'tarefa',
    agente: row.agent,
    agenteNome: agentInfo(row.agent).nome,
    tipo: row.kind,
    tipoRotulo: TASK_KIND_LABEL[row.kind],
    titulo: row.titulo,
    resumo: view.resumo,
    conteudo: view.conteudo,
    editavel: view.editavel,
    criadoEm: row.createdAt.toISOString(),
    href: view.href
  };
}

export function suggestionToItem(row: SuggestionRow): InboxItem {
  const view = toView(row);
  const present = presentSuggestion(view);
  const agente: AgentId = isAgentId(row.agent) ? row.agent : 'estrategista';
  return {
    id: itemId('sugestao', row.id),
    origem: 'sugestao',
    agente,
    agenteNome: agentInfo(agente).nome,
    tipo: 'pauta',
    tipoRotulo: TASK_KIND_LABEL.pauta,
    titulo: view.tema,
    resumo: present.resumo,
    conteudo: present.conteudo,
    editavel: present.editavel,
    criadoEm: view.createdAt,
    href: null
  };
}

/** Põe em cada item o estado do link do cliente (pelo id da tarefa). Itens sem link ficam como estão. */
export function withClientStatus(items: readonly InboxItem[], byTask: Readonly<Record<string, ClientLinkStatus>>): InboxItem[] {
  return items.map((item) => {
    const status = item.origem === 'tarefa' ? byTask[item.id.slice('tarefa:'.length)] : undefined;
    return status ? { ...item, cliente: status } : item;
  });
}

/** Mais novos primeiro; empate pelo id, para a ordem não mudar entre uma leitura e a outra. */
export const byNewest = (a: Pick<InboxItem, 'criadoEm' | 'id'>, b: Pick<InboxItem, 'criadoEm' | 'id'>): number =>
  a.criadoEm < b.criadoEm ? 1 : a.criadoEm > b.criadoEm ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** A caixa inteira: só o que está esperando (as linhas já decididas são ignoradas, por garantia). */
export function buildInbox(tasks: readonly TaskRow[], suggestions: readonly SuggestionRow[]): InboxItem[] {
  const items: InboxItem[] = [];
  for (const row of tasks) {
    if (row.estado !== 'aguardando_aprovacao') continue;
    const item = taskToItem(row);
    if (item) items.push(item);
  }
  for (const row of suggestions) if (row.status === 'sugerida') items.push(suggestionToItem(row));
  return items.sort(byNewest);
}

export interface InboxFilter {
  agente?: AgentId | null;
  tipo?: TaskKind | null;
}

export function filterInbox(items: readonly InboxItem[], filter: InboxFilter): InboxItem[] {
  return items.filter((i) => (!filter.agente || i.agente === filter.agente) && (!filter.tipo || i.tipo === filter.tipo));
}

export function countByOrigin(items: readonly InboxItem[]): Record<InboxOrigin, number> {
  return { tarefa: items.filter((i) => i.origem === 'tarefa').length, sugestao: items.filter((i) => i.origem === 'sugestao').length };
}

export interface InboxFacets {
  agentes: Array<{ id: AgentId; nome: string; total: number }>;
  tipos: Array<{ id: TaskKind; rotulo: string; total: number }>;
}

/** O que existe na caixa para os filtros da tela, na ordem do elenco e dos tipos; só quem tem item aparece. */
export function facetsOf(items: readonly InboxItem[]): InboxFacets {
  return {
    agentes: ROSTER.map((a) => ({ id: a.id, nome: a.nome, total: items.filter((i) => i.agente === a.id).length })).filter((a) => a.total > 0),
    tipos: TASK_KINDS.map((k) => ({ id: k, rotulo: TASK_KIND_LABEL[k], total: items.filter((i) => i.tipo === k).length })).filter((t) => t.total > 0)
  };
}

/** A resposta de `GET /api/agentes/aprovacoes`. `total` e `porOrigem` contam a caixa toda; `itens` já vem filtrado. */
export interface InboxResponse {
  itens: InboxItem[];
  total: number;
  porOrigem: Record<InboxOrigin, number>;
  filtros: InboxFacets;
}

export function buildInboxResponse(all: readonly InboxItem[], filter: InboxFilter): InboxResponse {
  return { itens: filterInbox(all, filter), total: all.length, porOrigem: countByOrigin(all), filtros: facetsOf(all) };
}
