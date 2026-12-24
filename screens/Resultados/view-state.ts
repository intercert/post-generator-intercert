// O que a tela Resultados mostra fica no endereço: a visão, o período, o tipo de publicação e a janela de exportar.
// Funções puras, sem tela nem rede: servem à tela, aos redirecionamentos dos endereços antigos e aos testes.
import type { PeriodId } from '@/lib/account-view';
import type { AdsPeriod } from '@/lib/ads/types';

export const RESULTS_PATH = '/visao-geral';

export type ResultsView = 'resumo' | 'publicacoes' | 'publico' | 'anuncios';
export type PublicationKind = 'posts' | 'stories';
export type ResultsPeriod = 'hoje' | '7d' | '30d' | '90d' | 'tudo';

export const VIEWS: readonly { id: ResultsView; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'publicacoes', label: 'Publicações' },
  { id: 'publico', label: 'Público' },
  { id: 'anuncios', label: 'Anúncios' }
];

export const PERIOD_LABELS: Record<ResultsPeriod, string> = { hoje: 'Hoje', '7d': '7 dias', '30d': '30 dias', '90d': '90 dias', tudo: 'Tudo' };

export const DEFAULT_PERIOD: ResultsPeriod = '30d';

export interface ResultsState {
  view: ResultsView;
  kind: PublicationKind;
  /** O período escolhido; cada visão usa o mais próximo que ela tem (ver `effectivePeriod`). */
  period: ResultsPeriod;
  /** A janela "Exportar relatório" está aberta. */
  exporting: boolean;
}

/** Lê o estado do endereço. Valor desconhecido vira o padrão. */
export function parseResultsState(params: { get(name: string): string | null }): ResultsState {
  const view = VIEWS.find((v) => v.id === params.get('ver'))?.id ?? 'resumo';
  const raw = params.get('periodo');
  return {
    view,
    kind: params.get('tipo') === 'stories' ? 'stories' : 'posts',
    period: raw !== null && Object.hasOwn(PERIOD_LABELS, raw) ? (raw as ResultsPeriod) : DEFAULT_PERIOD,
    exporting: params.get('exportar') === '1'
  };
}

/** O endereço de um estado; o que é padrão não aparece. */
export function resultsHref(state: Partial<ResultsState>): string {
  const params = new URLSearchParams();
  if (state.view && state.view !== 'resumo') params.set('ver', state.view);
  if (state.view === 'publicacoes' && state.kind === 'stories') params.set('tipo', 'stories');
  if (state.period && state.period !== DEFAULT_PERIOD) params.set('periodo', state.period);
  if (state.exporting) params.set('exportar', '1');
  const query = params.toString();
  return query ? `${RESULTS_PATH}?${query}` : RESULTS_PATH;
}

/** Os períodos que o seletor oferece em cada visão. O público é a leitura mais recente: não tem período. */
export function periodsFor(view: ResultsView, kind: PublicationKind): readonly ResultsPeriod[] {
  if (view === 'publico') return [];
  if (view === 'anuncios') return ['hoje', '7d', '30d', '90d'];
  // O painel entrega os stories dos últimos 30 dias
  if (view === 'publicacoes') return kind === 'stories' ? ['7d', '30d'] : ['7d', '30d', '90d', 'tudo'];
  return ['7d', '30d', '90d'];
}

/** O escolhido, se a visão o tem; senão o mais próximo (o mais curto para "Hoje", o mais longo para os demais). */
export function effectivePeriod(chosen: ResultsPeriod, view: ResultsView, kind: PublicationKind): ResultsPeriod {
  const allowed = periodsFor(view, kind);
  if (allowed.length === 0 || allowed.includes(chosen)) return chosen;
  return chosen === 'hoje' ? allowed[0]! : allowed[allowed.length - 1]!;
}

/** O período do Resumo, do Analista e do relatório do período escolhido. */
export function overviewPeriod(chosen: ResultsPeriod): PeriodId {
  return effectivePeriod(chosen, 'resumo', 'posts') as PeriodId;
}

export function adsPeriod(chosen: ResultsPeriod): AdsPeriod {
  return effectivePeriod(chosen, 'anuncios', 'posts') as AdsPeriod;
}

const DAYS: Record<ResultsPeriod, number | null> = { hoje: 1, '7d': 7, '30d': 30, '90d': 90, tudo: null };

/** Quantos dias o período cobre; nulo em "Tudo". */
export function periodDays(period: ResultsPeriod): number | null {
  return DAYS[period];
}

/** " nos últimos 30 dias", para completar uma frase; vazio em "Tudo". */
export function periodSuffix(period: ResultsPeriod): string {
  const days = DAYS[period];
  return days === null ? '' : ` nos últimos ${days} dias`;
}

/**
 * O instante (em milissegundos) está no período que termina em `now`? Vale o dia de hoje, e o que está agendado para
 * depois de `now` também passa.
 */
export function withinPeriod(at: number, now: number, period: ResultsPeriod): boolean {
  const days = DAYS[period];
  return days === null || at >= now - days * 86_400_000;
}

/** As telas antigas que viraram uma visão (ou a exportação) de Resultados. */
export type LegacyScreen = 'posts' | 'insights' | 'stories' | 'publico' | 'anuncios' | 'relatorios';

/** Para onde vai um endereço antigo, mantendo os parâmetros que vieram. */
export function legacyHref(from: LegacyScreen, searchParams: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(searchParams)) {
    for (const item of [value].flat()) if (item !== undefined) params.append(name, item);
  }
  if (from === 'relatorios') params.set('exportar', '1');
  else if (from === 'publico' || from === 'anuncios') params.set('ver', from);
  else {
    params.set('ver', 'publicacoes');
    if (from === 'stories') params.set('tipo', 'stories');
    else {
      params.delete('tipo');
      // A tela Posts mostrava tudo o que foi coletado, sem recorte de período
      if (!params.has('periodo')) params.set('periodo', 'tudo');
    }
  }
  return `${RESULTS_PATH}?${params.toString()}`;
}
