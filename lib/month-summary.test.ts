import { describe, expect, it } from 'vitest';
import { describeMonthSummary, summarizeMonth } from './month-summary';

describe('summarizeMonth', () => {
  it('conta postados e agendados', () => {
    const entries = ['postado', 'postado', 'agendado', 'pendente', 'gerado'].map((status) => ({ status }) as { status: never });
    expect(summarizeMonth(entries)).toEqual({ total: 5, postados: 2, agendados: 1 });
  });

  it('mês vazio dá zeros', () => {
    expect(summarizeMonth([])).toEqual({ total: 0, postados: 0, agendados: 0 });
  });
});

describe('describeMonthSummary', () => {
  it('só cita agendados quando há', () => {
    expect(describeMonthSummary({ total: 20, postados: 9, agendados: 0 })).toBe('9 de 20 postados');
    expect(describeMonthSummary({ total: 20, postados: 9, agendados: 3 })).toBe('9 de 20 postados · 3 agendados');
  });

  it('usa o singular', () => {
    expect(describeMonthSummary({ total: 1, postados: 1, agendados: 1 })).toBe('1 de 1 postado · 1 agendado');
  });
});
