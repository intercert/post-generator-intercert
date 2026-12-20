// O próximo passo depois de o dono aprovar algo: para onde o conteúdo vai, sem redigitar nem gerar de novo. Puro (sem
// React, banco nem rede). Só descreve o caminho: gerar, agendar e publicar continuam sendo cliques do dono (AD-8).
import { calendarHref, carouselView, postHref, readArtOutput } from '@/lib/agents/art-types';
import { readPostDraft } from '@/lib/agents/order-output';
import { readPlan } from '@/lib/agents/publication-plan';
import { PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';

/** `arte`: gerar a arte do texto aprovado ali mesmo (o custo aparece antes). `link`: um botão que leva adiante. */
export type NextStep =
  | { tipo: 'arte'; taskId: string; slides: number }
  | { tipo: 'link'; href: string; rotulo: string; dica: string };

const link = (href: string, rotulo: string, dica: string): NextStep => ({ tipo: 'link', href, rotulo, dica });

/** Depois de uma arte aprovada: o post já está num dia do calendário, falta publicar ou agendar. */
function afterArt(output: unknown): NextStep | null {
  const art = readArtOutput(output);
  if (!art) return null;
  if (carouselView(output)) {
    return link(calendarHref(art.date), 'Ver no Calendário', 'O painel ainda não publica carrossel: baixe os slides e publique pelo aplicativo do Instagram.');
  }
  if (!PUBLISHABLE_FORMATS.includes(art.formatId)) {
    return link(postHref(art.date, art.slot), 'Abrir o post', 'O painel só publica posts de feed. Abra o post para baixar a arte e publicar pelo Instagram.');
  }
  return link(postHref(art.date, art.slot), 'Publicar ou agendar', 'A arte já está no calendário. Publicar ou agendar é o próximo clique, seu.');
}

/**
 * O próximo passo que o endereço do resultado (`href`) não diz sozinho: gerar a arte de um texto, publicar uma arte, ver um
 * agendamento. Nulo nos outros casos; a tela usa então `stepFromHref`.
 */
export function nextStepOfTask(kind: string, taskId: string, output: unknown): NextStep | null {
  if (kind === 'post') {
    const draft = readPostDraft(output);
    return draft ? { tipo: 'arte', taskId, slides: draft.slides?.length ?? 0 } : null;
  }
  if (kind === 'arte') return afterArt(output);
  if (kind === 'publicacao') return link(calendarHref(readPlan(output)?.date), 'Ver no Calendário', 'O agendamento aparece no dia do calendário.');
  return null;
}

/** O botão para o `href` de um resultado aprovado, com o nome do lugar aonde ele leva. */
export function stepFromHref(href: string | null): NextStep | null {
  if (!href) return null;
  if (href.startsWith('/funil')) return link(href, 'Ver o funil', 'No funil você escolhe quando enviar as peças à agência.');
  if (href.startsWith('/?data=')) return link(href, 'Gerar o post deste dia', 'O rascunho está no calendário. A geração só começa quando você clicar.');
  return link(href, 'Abrir no Criar post', 'Leve o tema para o Criar post.');
}

/** O que mostrar depois de aprovar. */
export const stepOfResult = (result: { proximo?: NextStep; href?: string | null }): NextStep | null => result.proximo ?? stepFromHref(result.href ?? null);
