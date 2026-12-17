// Só para testes: um elenco em que um agente (de teste) ainda está "em breve". Hoje todos os agentes reais já trabalham,
// mas a tela Equipe, a autonomia e as aprovações têm de continuar tratando bem quem ainda não trabalha. Os testes usam isto
// com `vi.mock('@/lib/agents/roster', ...)` em vez de depender de um agente real estar "em breve".
import type * as RosterModule from '@/lib/agents/roster';

type Roster = typeof RosterModule;

/** O módulo do elenco com `agentId` marcado como "em breve" (no `ROSTER` e no que o lê). */
export function rosterWithComingSoon(real: Roster, agentId: Roster['AGENT_IDS'][number]): Roster {
  const ROSTER = real.ROSTER.map((a) => (a.id === agentId ? { ...a, situacao: 'em-breve' as const } : a));
  return {
    ...real,
    ROSTER,
    agentInfo: (id) => ROSTER.find((a) => a.id === id) as (typeof ROSTER)[number],
    agentOfAiTask: (task) => ROSTER.find((a) => a.tarefasIa.includes(task))?.id ?? null
  };
}
