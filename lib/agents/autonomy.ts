// Quanto o dono quer ser consultado. Regra fixa (AD-8): o que vira texto/arte para publicar ou entra no calendário
// (`post`, `pauta`, `arte`, `publicacao`, `funil`) SEMPRE espera a decisão; só o que é conferência interna pode se aprovar sozinho. Quem termina uma
// tarefa chama `needsApproval` para decidir entre `aguardando_aprovacao` e `aprovada`.
import type { AutonomyLevel, TaskKind } from '@/lib/agents/task-types';

const ALWAYS_ASK: readonly TaskKind[] = ['post', 'pauta', 'arte', 'publicacao', 'funil'];

/** Só informa (não muda nada no calendário nem na conta): nasce já `aprovada`, sem esperar o dono. */
const INFORMATIVE: readonly TaskKind[] = ['analise'];

export function needsApproval(level: AutonomyLevel | null | undefined, kind: TaskKind): boolean {
  if (INFORMATIVE.includes(kind)) return false;
  if (ALWAYS_ASK.includes(kind)) return true;
  return (level ?? 'sempre_pedir') === 'sempre_pedir';
}

export function parseAutonomy(value: unknown): AutonomyLevel {
  return value === 'pedir_so_o_importante' ? 'pedir_so_o_importante' : 'sempre_pedir';
}
