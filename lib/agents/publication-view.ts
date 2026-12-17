// Como uma tarefa `publicacao` (Gerente de publicação) aparece na caixa de Aprovações. Contrato: `AgentTask.output` guarda
// o PLANO `{ date, slot, quando, motivo }` de um `Post` do calendário. Aprovar o plano NÃO publica (AD-8): leva o dono a
// confirmar pelo fluxo existente de `lib/publishing/`. A sessão do Gerente troca o corpo de `presentPublication` (e só ele).
import type { TaskPresentation } from '@/lib/agents/inbox-view';

export function presentPublication(titulo: string, output: unknown): TaskPresentation {
  void output;
  return { resumo: titulo, conteudo: { campos: [], revisao: null, justificativa: null }, editavel: null, href: null };
}
