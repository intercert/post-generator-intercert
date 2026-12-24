// Como a tela escreve a medição do funil: número ou "Sem dado", a linha de contagens, a situação de uma peça e a lista dos
// posts para ligar. Puro e sem import de servidor, então o navegador usa. Número ausente é "Sem dado", nunca zero.
import type { MetricSum, PieceFlow, PieceResult, PieceSituation } from '@/lib/agents/funnel-results-types';

export const NO_DATA_LABEL = 'Sem dado';

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

/** O número da soma, ou "Sem dado" quando nenhum post tem o número. Zero verdadeiro aparece como "0". */
export function metricValue(sum: MetricSum | null | undefined): string {
  return !sum || sum.total === null ? NO_DATA_LABEL : sum.total.toLocaleString('pt-BR');
}

/** De quantos posts a soma veio: "em 2 de 3 posts" ou, sem número nenhum, "nenhum dos 3 posts". Vazio sem posts publicados. */
export function metricCoverage(sum: MetricSum | null | undefined): string {
  if (!sum) return '';
  const all = sum.comDado + sum.semDado;
  if (all === 0) return '';
  if (sum.comDado === 0) return all === 1 ? 'o post não tem esse número' : `nenhum dos ${all} posts tem esse número`;
  if (sum.semDado === 0) return all === 1 ? 'em 1 post' : `em todos os ${all} posts`;
  return `em ${sum.comDado} de ${all} posts`;
}

/** "3 planejadas · 2 escritas · 2 ligadas · 1 publicada". */
export function flowLine(flow: PieceFlow): string {
  return [
    plural(flow.planejadas, 'planejada', 'planejadas'),
    plural(flow.escritas, 'escrita', 'escritas'),
    plural(flow.ligadas, 'ligada', 'ligadas'),
    plural(flow.publicadas, 'publicada', 'publicadas')
  ].join(' · ');
}

export interface SituationView {
  label: string;
  tone: 'ok' | 'espera' | 'neutro';
}

const SITUATION: Record<PieceSituation, SituationView> = {
  'sem-ligacao': { label: 'Sem post ligado', tone: 'neutro' },
  'ligada-sem-publicacao': { label: 'Post ainda não publicado', tone: 'espera' },
  'publicada-sem-coleta': { label: 'Publicado, sem números ainda', tone: 'espera' },
  'publicada-com-numeros': { label: 'Publicado, com números', tone: 'ok' }
};

export const situationView = (situacao: PieceSituation | null | undefined): SituationView => SITUATION[situacao ?? 'sem-ligacao'];

/** "10/12/2026 · posição 1". */
export function postLabel(date: string | null, slot: number | null): string {
  if (!date || slot === null) return NO_DATA_LABEL;
  return `${date.split('-').reverse().join('/')} · posição ${slot}`;
}

/** Os números de uma peça em uma linha: "alcance Sem dado · interações 12". Nulo se a peça não tem coleta. */
export function pieceNumbers(result: Pick<PieceResult, 'valores'> | null | undefined): string | null {
  const v = result?.valores;
  if (!v) return null;
  const show = (n: number | null) => (n === null ? NO_DATA_LABEL : n.toLocaleString('pt-BR'));
  return `alcance ${show(v.reach)} · interações ${show(v.total_interactions)} · salvamentos ${show(v.saved)}`;
}

/** Um post do calendário como o seletor o mostra. */
export interface PostOption {
  date: string;
  slot: number;
  titulo: string;
}

/** Os posts para o seletor: do mais novo ao mais antigo; o texto traz dia, posição e título. */
export function postOptions(posts: ReadonlyArray<{ date: string; slot: number; titulo: string }>): Array<PostOption & { value: string; label: string }> {
  return [...posts]
    .sort((a, b) => (a.date === b.date ? b.slot - a.slot : a.date < b.date ? 1 : -1))
    .map((p) => ({ date: p.date, slot: p.slot, titulo: p.titulo, value: `${p.date}:${p.slot}`, label: `${postLabel(p.date, p.slot)} · ${p.titulo.trim() || 'Sem título'}` }));
}
