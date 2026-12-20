// O que cada mesa do Escritório mostra, a partir do que a Equipe e a caixa de Aprovações já sabem. Nada é inventado:
// sem tarefa esperando, em andamento ou atividade recente, a mesa fica apagada.
import type { AgentId } from '@/lib/agents/roster';
import type { InboxItem } from '@/lib/agents/inbox';
import { formatLastActivity } from '@/lib/agents/team-format';
import type { AgentCard } from '@/lib/agents/team-view';

/** Atividade mais nova que isto conta como "trabalhando hoje". */
const RECENT_MS = 24 * 60 * 60 * 1000;

export type DeskState = 'esperando' | 'trabalhando' | 'parado';

export interface Desk {
  id: AgentId;
  nome: string;
  estado: DeskState;
  frase: string;
}

export function deskOf(agent: AgentCard, pending: readonly Pick<InboxItem, 'agente'>[], now: Date): Desk {
  const waiting = pending.filter((i) => i.agente === agent.id).length;
  const running = agent.tasks.em_andamento;
  const recent = agent.lastActivityAt !== null && now.getTime() - new Date(agent.lastActivityAt).getTime() < RECENT_MS;
  const base = { id: agent.id, nome: agent.nome };
  if (waiting > 0) return { ...base, estado: 'esperando', frase: waiting === 1 ? '1 item esperando você' : `${waiting} itens esperando você` };
  if (running > 0) return { ...base, estado: 'trabalhando', frase: running === 1 ? '1 tarefa em andamento' : `${running} tarefas em andamento` };
  if (recent) return { ...base, estado: 'trabalhando', frase: `trabalhou ${formatLastActivity(agent.lastActivityAt, now).toLowerCase()}` };
  return { ...base, estado: 'parado', frase: 'sem tarefa agora' };
}
