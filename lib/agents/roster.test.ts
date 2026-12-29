import { describe, expect, it } from 'vitest';
import { AI_TASKS } from '@/lib/ai/usage';
import { agentOfAiTask, AGENT_IDS, isAgentId, ROSTER } from './roster';
import { LEAD_STAGES } from '@/lib/leads/lead-types';
import { FUNNEL_STATES } from './funnel-types';
import { AUTONOMY_LEVELS, REQUEST_STATES, TASK_STATES } from './task-types';

describe('equipe de agentes', () => {
  it('tem um agente por id, sem repetir', () => {
    expect(ROSTER.map((a) => a.id)).toEqual([...AGENT_IDS]);
  });

  it('cada tarefa de IA pertence a no máximo um agente, e as usadas têm dono', () => {
    const owners = ROSTER.flatMap((a) => a.tarefasIa);
    expect(new Set(owners).size).toBe(owners.length);
    // A conversa do produto é atendida por vários agentes (lib/products/agents.ts), então não é de nenhum da equipe
    for (const task of AI_TASKS.filter((t) => t !== 'conversa-produto' && t !== 'retorno-lead' && t !== 'resposta-social')) expect(agentOfAiTask(task)).not.toBeNull();
  });

  it('o Arquiteto de funil já trabalha: são 7 agentes ativos e ele é o dono da tarefa funil-marketing', () => {
    expect(ROSTER).toHaveLength(7);
    expect(ROSTER.every((a) => a.situacao === 'ativo')).toBe(true);
    expect(agentOfAiTask('funil-marketing')).toBe('arquiteto-de-funil');
  });

  it('reconhece só ids válidos', () => {
    expect(isAgentId('estrategista')).toBe(true);
    expect(isAgentId('hacker')).toBe(false);
  });

  it('os estados combinam com o esquema do banco', async () => {
    const { readFileSync } = await import('node:fs');
    const schema = readFileSync('prisma/schema.prisma', 'utf8');
    const values = (name: string) => (schema.match(new RegExp(`enum ${name} \\{([^}]*)\\}`))?.[1] ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    expect(values('TarefaEstado')).toEqual([...TASK_STATES]);
    expect(values('PedidoEstado')).toEqual([...REQUEST_STATES]);
    expect(values('AutonomiaNivel')).toEqual([...AUTONOMY_LEVELS]);
    expect(values('FunilEstado')).toEqual([...FUNNEL_STATES]);
    expect(values('LeadEstagio')).toEqual([...LEAD_STAGES]);
  });
});
