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
  /** Se o post salvo do dia é um story, lido depois de `hasPost`. */
  isStoryPost: () => boolean;
  /** Pede o plano de publicação e devolve o horário em texto. */
  requestPlan: () => Promise<string>;
}

export type EntryFormat = 'feed' | 'carrossel' | 'reel' | 'story';

/** O formato que o Estrategista sugeriu, anotado nos detalhes do dia; sem anotação, feed. */
export function formatOfEntry(entry: { detalhes?: string }): EntryFormat {
  const found = /Formato sugerido: (Carrossel|Reel|Story)\./.exec(entry.detalhes ?? '');
  return found ? (found[1].toLowerCase() as EntryFormat) : 'feed';
}

// Feed e story são publicados pelo sistema; no carrossel não se propõe horário, para não ir só a capa
const CARROSSEL_MANUAL = 'Capa do carrossel pronta. O sistema ainda não monta nem publica os slides pela pauta.';
const NOT_A_STORY = 'A pauta pede story, mas o post salvo neste dia não é um story. Nada foi proposto para não sair no feed: gere o story ou ajuste a pauta.';

export async function prepareEntry(deps: PrepareDeps, entry: Pick<CalendarEntry, 'date' | 'slot' | 'status'> & { detalhes?: string }): Promise<PrepareOutcome> {
  const formato = formatOfEntry(entry);
  if (formato === 'reel') return { mensagem: 'Reel é vídeo: o sistema não gera. Crie o roteiro dele.', href: '/?modo=roteiro' };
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

  const href = `/?data=${entry.date}&pos=${entry.slot}`;
  if (formato === 'carrossel') return { mensagem: CARROSSEL_MANUAL, href };
  if (formato === 'story' && !deps.isStoryPost()) return { mensagem: NOT_A_STORY, href };

  try {
    const quando = await deps.requestPlan();
    return { mensagem: `Posso agendar para ${quando}?`, href: '/aprovacoes' };
  } catch (error) {
    // A arte está salva; só o horário não pôde ser proposto (ex.: Instagram desconectado)
    const motivo = error instanceof Error ? error.message : 'Não foi possível sugerir o horário.';
    return { mensagem: `Arte pronta. ${motivo}`, href };
  }
}
