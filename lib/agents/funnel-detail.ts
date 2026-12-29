// O detalhamento de uma etapa do funil, em funções puras (sem React, sem rede, sem banco). Só usa o que o funil já tem:
// nenhum número é inventado, e dado ausente vira "Sem dado". Os dias são os do próprio funil (dia 1, dia 2...), não datas.
import {
  FUNNEL_DAYS,
  FUNNEL_STAGES,
  PIECE_KINDS,
  PIECE_KIND_LABEL,
  isInstagramPiece,
  isSupportPiece,
  type FunnelPieceView,
  type FunnelStage,
  type FunnelView,
  type PieceKind
} from './funnel-types';
import { NO_DATA, dayRangeLabel, groupByStage, textOrNoData, type PieceCounts } from './funnel-view';

/** Os números que a coleta de Insights guarda dos posts publicados (veja `PostInsight` no schema do Prisma). */
const COLLECTED_METRICS: readonly { nome: string; padrao: RegExp }[] = [
  { nome: 'alcance', padrao: /alcance/i },
  { nome: 'salvamentos', padrao: /salvamento/i },
  { nome: 'compartilhamentos', padrao: /compartilhamento/i },
  { nome: 'curtidas', padrao: /curtida/i },
  { nome: 'comentários', padrao: /coment[aá]rio/i },
  { nome: 'interações', padrao: /intera[cç](ão|ões)/i }
];

const list = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

/** Onde acompanhar a métrica da etapa: o que o sistema coleta e o que fica por fora. */
export function howToMeasure(metrica: string | null | undefined): string {
  const texto = textOrNoData(metrica);
  if (texto === NO_DATA) return NO_DATA;
  const coletadas = COLLECTED_METRICS.filter((m) => m.padrao.test(texto)).map((m) => m.nome);
  if (coletadas.length === 0) {
    return 'O sistema não coleta esta métrica: acompanhe por fora (planilha, atendimento ou o próprio aplicativo do Instagram).';
  }
  return `Em Resultados, na aba Publicações, depois que os posts forem publicados, veja ${list.format(coletadas)}. O que mais a métrica citar precisa ser acompanhado por fora.`;
}

/** `enviada` vale para peças do Instagram; `com-texto`, para as de apoio; o resto está pendente. */
export type PieceSituation = 'enviada' | 'com-texto' | 'pendente';

export function pieceSituation(piece: Pick<FunnelPieceView, 'tipo' | 'requestId' | 'texto'>): PieceSituation {
  if (isInstagramPiece(piece.tipo) && piece.requestId) return 'enviada';
  if (isSupportPiece(piece.tipo) && piece.texto?.trim()) return 'com-texto';
  return 'pendente';
}

/** O rótulo da situação; o que está pendente diz o que falta. */
export function situationLabel(piece: Pick<FunnelPieceView, 'tipo' | 'requestId' | 'texto'>): string {
  const situacao = pieceSituation(piece);
  if (situacao === 'enviada') return 'Enviada à agência';
  if (situacao === 'com-texto') return 'Texto escrito';
  return isSupportPiece(piece.tipo) ? 'Falta o texto' : 'Falta enviar';
}

export interface StageCta {
  texto: string;
  /** Quantas peças da etapa usam esta chamada. */
  pecas: number;
}

/** As chamadas diferentes das peças, da mais usada para a menos usada; vazias ficam de fora. */
export function stageCtas(pecas: readonly FunnelPieceView[]): StageCta[] {
  const found = new Map<string, StageCta>();
  for (const p of pecas) {
    const texto = p.cta?.trim();
    if (!texto) continue;
    const key = texto.toLocaleLowerCase('pt-BR');
    const current = found.get(key);
    if (current) current.pecas += 1;
    else found.set(key, { texto, pecas: 1 });
  }
  return [...found.values()].sort((a, b) => b.pecas - a.pecas);
}

export interface KindCount {
  tipo: PieceKind;
  label: string;
  total: number;
}

/** Peças por tipo, na ordem do contrato; só os tipos que aparecem. */
export function countByKind(pecas: readonly FunnelPieceView[]): KindCount[] {
  return PIECE_KINDS.map((tipo) => ({ tipo, label: PIECE_KIND_LABEL[tipo], total: pecas.filter((p) => p.tipo === tipo).length })).filter((k) => k.total > 0);
}

export interface CalendarDay {
  dia: number;
  /** O dia está na faixa da etapa; `false` só aparece quando há peça fora dela. */
  naEtapa: boolean;
  pecas: FunnelPieceView[];
}

export interface CalendarWeek {
  /** Semana do funil: a 1 vai do dia 1 ao 7. */
  numero: number;
  dias: CalendarDay[];
  totalPecas: number;
}

const isDay = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1;
const weekOf = (dia: number) => Math.floor((dia - 1) / 7) + 1;

/** Todos os dias da etapa (e os de peças fora da faixa), agrupados por semana do funil. */
export function stageCalendar(pecas: readonly FunnelPieceView[], inicio: number | null, fim: number | null): CalendarWeek[] {
  const days = new Map<number, CalendarDay>();
  if (inicio !== null && fim !== null) {
    for (let dia = inicio; dia <= Math.min(fim, FUNNEL_DAYS.max); dia++) days.set(dia, { dia, naEtapa: true, pecas: [] });
  }
  for (const piece of pecas) {
    if (!isDay(piece.dia)) continue;
    let day = days.get(piece.dia);
    if (!day) {
      // Sem a faixa da etapa não há "fora da etapa"
      day = { dia: piece.dia, naEtapa: inicio === null, pecas: [] };
      days.set(piece.dia, day);
    }
    day.pecas.push(piece);
  }
  const weeks = new Map<number, CalendarWeek>();
  for (const day of [...days.values()].sort((a, b) => a.dia - b.dia)) {
    const numero = weekOf(day.dia);
    const week = weeks.get(numero) ?? { numero, dias: [], totalPecas: 0 };
    week.dias.push(day);
    week.totalPecas += day.pecas.length;
    weeks.set(numero, week);
  }
  return [...weeks.values()];
}

export interface FunnelStageDetail {
  etapa: FunnelStage;
  /** De 1 a 4. */
  posicao: number;
  label: string;
  hint: string;
  objetivo: string;
  publico: string;
  mensagem: string;
  metrica: string;
  comoMedir: string;
  /** "Dias 1 a 10". */
  faixa: string;
  /** Quantos dias a etapa dura; nulo sem a faixa. */
  duracao: number | null;
  ctas: StageCta[];
  tipos: KindCount[];
  semanas: CalendarWeek[];
  /** Peças sem dia válido, que não cabem no calendário. */
  semDia: FunnelPieceView[];
  situacao: PieceCounts & { pendentes: number };
}

export function stageDetail(funil: FunnelView, etapa: FunnelStage): FunnelStageDetail {
  const posicao = FUNNEL_STAGES.indexOf(etapa);
  const group = groupByStage(funil)[posicao];
  const { info, pecas, counts } = group;
  const temFaixa = dayRangeLabel(info?.diaInicio, info?.diaFim) !== NO_DATA;
  const inicio = temFaixa ? Math.floor(info!.diaInicio) : null;
  const fim = temFaixa ? Math.floor(info!.diaFim) : null;
  return {
    etapa,
    posicao: posicao + 1,
    label: group.label,
    hint: group.hint,
    objetivo: group.objetivo,
    publico: textOrNoData(funil.briefing?.publico),
    mensagem: group.mensagem,
    metrica: group.metrica,
    comoMedir: howToMeasure(info?.metrica),
    faixa: group.faixa,
    duracao: inicio !== null && fim !== null ? fim - inicio + 1 : null,
    ctas: stageCtas(pecas),
    tipos: countByKind(pecas),
    semanas: stageCalendar(pecas, inicio, fim),
    semDia: pecas.filter((p) => !isDay(p.dia)),
    situacao: { ...counts, pendentes: counts.naoEnviadas + counts.apoio - counts.comTexto }
  };
}
