// Como uma tarefa `publicacao` (Gerente de publicação) aparece na caixa de Aprovações. Contrato: `AgentTask.output` guarda
// o PLANO `{ date, slot, quando, motivo }` de um `Post` do calendário. Aprovar o plano é o clique do dono que agenda pelo
// fluxo existente de `lib/publishing/` (AD-8): nenhum agente agenda por conta própria. Puro e sem imports de servidor.
import { artImageHref } from '@/lib/agents/art-types';
import type { TaskPresentation } from '@/lib/agents/inbox-view';
import { formatQuando, localInputFromQuando, readPlan } from '@/lib/agents/publication-plan';
import { formatDay } from '@/lib/calendar';

const SUMMARY_MAX = 140;

function clipLine(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** "Publicar em 18/12 às 12h — motivo", com o motivo cortado para caber no cartão. */
export function planSummary(quando: string, motivo: string): string {
  const head = `Publicar em ${formatQuando(quando)}`;
  return motivo ? `${head} — ${clipLine(motivo, Math.max(20, SUMMARY_MAX - head.length - 3))}` : head;
}

export function presentPublication(titulo: string, output: unknown): TaskPresentation {
  const plan = readPlan(output);
  if (!plan) {
    return { resumo: titulo, conteudo: { campos: [], revisao: null, justificativa: null }, editavel: null, href: null };
  }
  return {
    resumo: planSummary(plan.quando, plan.motivo),
    conteudo: {
      campos: [
        { rotulo: 'Post', valor: `${formatDay(plan.date, true)}${plan.slot > 1 ? ` (${plan.slot}º do dia)` : ''}` },
        { rotulo: 'Publicar em', valor: formatQuando(plan.quando) },
        ...(plan.motivo ? [{ rotulo: 'Por quê', valor: plan.motivo }] : [])
      ],
      revisao: null,
      justificativa: null,
      imagem: { src: artImageHref(plan.date, plan.slot), alt: `Arte do post de ${formatDay(plan.date, true)}` }
    },
    // O dono muda só o horário, no campo da própria gaveta (`PublicationPlan`), em hora de São Paulo
    editavel: { tipo: 'publicacao', valores: { quando: localInputFromQuando(plan.quando) } },
    href: null
  };
}
