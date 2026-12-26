// "Preparar": depois do clique do dono, gera a arte e a legenda de um dia do calendário e pede o horário. Nada é
// publicado nem agendado aqui: o plano fica em Aprovações esperando o segundo clique. Um post que já existe nunca é
// gerado de novo (não gasta IA nem substitui o que o dono tem).
import type { CalendarEntry } from '@/lib/calendar';
import type { PrepareOutcome } from './queue';

export interface PrepareDeps {
  /** Se o dia já tem post salvo, lido agora do banco. Lança se não der para saber. */
  hasPost: () => Promise<boolean>;
  /** Gera a arte e a legenda e devolve como gravar. */
  generate: () => Promise<() => Promise<string | null>>;
  markGenerated: () => Promise<string | null>;
  /** Pede o plano de publicação e devolve o horário em texto. */
  requestPlan: () => Promise<string>;
}

export async function prepareEntry(deps: PrepareDeps, entry: Pick<CalendarEntry, 'date' | 'slot' | 'status'>): Promise<PrepareOutcome> {
  if (entry.status === 'agendado' || entry.status === 'postado') throw new Error('Este post já está agendado ou publicado.');

  if (!(await deps.hasPost())) {
    const save = await deps.generate();
    // A geração demora: alguém pode ter salvado outro post neste dia enquanto isso
    if (await deps.hasPost()) throw new Error('Este dia ganhou outro post enquanto a arte era gerada. Nada foi substituído.');
    const failure = await save();
    if (failure) throw new Error(`A arte foi gerada, mas não foi salva: ${failure}`);
    const marking = await deps.markGenerated();
    if (marking) throw new Error(`O post foi salvo, mas o Calendário não foi atualizado: ${marking}`);
  }

  try {
    const quando = await deps.requestPlan();
    return { mensagem: `Posso agendar para ${quando}?`, href: '/aprovacoes' };
  } catch (error) {
    // A arte está salva; só o horário não pôde ser proposto (ex.: Instagram desconectado)
    const motivo = error instanceof Error ? error.message : 'Não foi possível sugerir o horário.';
    return { mensagem: `Arte pronta. ${motivo}`, href: `/?data=${entry.date}&pos=${entry.slot}` };
  }
}
