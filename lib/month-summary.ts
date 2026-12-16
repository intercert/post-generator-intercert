import type { CalendarEntry } from './calendar';

export interface MonthSummary {
  total: number;
  postados: number;
  agendados: number;
}

/** Resumo de um mês do calendário: quantos posts há, quantos saíram e quantos estão agendados. */
export function summarizeMonth(entries: readonly Pick<CalendarEntry, 'status'>[]): MonthSummary {
  return {
    total: entries.length,
    postados: entries.filter((e) => e.status === 'postado').length,
    agendados: entries.filter((e) => e.status === 'agendado').length
  };
}

/** Frase do resumo, ex.: "9 de 20 postados · 3 agendados". */
export function describeMonthSummary({ total, postados, agendados }: MonthSummary): string {
  const done = `${postados} de ${total} ${total === 1 ? 'postado' : 'postados'}`;
  return agendados > 0 ? `${done} · ${agendados} ${agendados === 1 ? 'agendado' : 'agendados'}` : done;
}
