// Como uma tarefa `arte` (Diretor de arte) aparece na caixa de Aprovações. Contrato: `AgentTask.output` guarda
// `{ postId, date, slot, formatId, titulo }`, em que `postId` é um `Post` salvo no calendário (com a imagem). A sessão do
// Diretor de arte troca o corpo de `presentArt` (e só ele); este é o ponto provisório.
import type { TaskPresentation } from '@/lib/agents/inbox-view';

export function presentArt(titulo: string, output: unknown): TaskPresentation {
  void output;
  return { resumo: titulo, conteudo: { campos: [], revisao: null, justificativa: null }, editavel: null, href: null };
}
