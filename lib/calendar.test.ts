import { describe, expect, it } from 'vitest';
import {
  ENTRY_LIMITS,
  entryKey,
  formatDay,
  freeSlot,
  isValidDate,
  monthWeeks,
  normalizeEntries,
  normalizeEntry,
  parseCalendarText,
  parseISO,
  parseSlot,
  todayISO,
  toISO,
  weekdayOf
} from '@/lib/calendar';

// As datas dos testes nascem no fuso local (new Date(ano, mês, dia)), como no código.

describe('T-01 datas do calendário', () => {
  it('aceita um dia 29 de fevereiro de ano bissexto', () => {
    expect(parseISO('2028-02-29')).toEqual({ year: 2028, month: 1, day: 29 });
  });

  it('rejeita datas que o JavaScript "corrigiria" e formatos fora do padrão', () => {
    expect(parseISO('2026-02-30')).toBeNull();
    expect(parseISO('2026-02-29')).toBeNull();
    expect(parseISO('2026-13-01')).toBeNull();
    expect(parseISO('2026-1-5')).toBeNull();
    expect(parseISO(20260105)).toBeNull();
    expect(parseISO(null)).toBeNull();
  });

  it('isValidDate acompanha parseISO', () => {
    expect(isValidDate('2026-10-15')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
  });

  it('toISO e todayISO usam mês começando em zero e preenchem com zeros', () => {
    expect(toISO(2026, 11, 25)).toBe('2026-12-25');
    expect(todayISO(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('parseSlot só aceita 1 ou 2, como número ou texto', () => {
    expect(parseSlot(1)).toBe(1);
    expect(parseSlot('2')).toBe(2);
    expect(parseSlot(3)).toBeNull();
    expect(parseSlot('')).toBeNull();
    expect(parseSlot(' ')).toBeNull();
    expect(parseSlot('abc')).toBeNull();
    expect(parseSlot(null)).toBeNull();
  });

  it('freeSlot devolve a primeira posição livre ou null quando o dia está cheio', () => {
    expect(freeSlot([])).toBe(1);
    expect(freeSlot([1])).toBe(2);
    expect(freeSlot([2])).toBe(1);
    expect(freeSlot([1, 2])).toBeNull();
    expect(entryKey('2026-10-15', 2)).toBe('2026-10-15:2');
  });
});

describe('T-02 entrada normalizada', () => {
  it('limpa textos, descarta valores que não são texto e volta ao padrão no que for inválido', () => {
    const entry = normalizeEntry({
      date: '2026-10-15',
      slot: '2',
      ocasioes: ['  Dia   do professor ', 42, '', 'x'.repeat(200)],
      objetivo: '  postar   para engajamento ',
      detalhes: '  contexto  ',
      status: 'inexistente'
    });
    expect(entry).toEqual({
      date: '2026-10-15',
      slot: 2,
      ocasioes: ['Dia do professor', 'x'.repeat(ENTRY_LIMITS.ocasiao)],
      objetivo: 'postar para engajamento',
      detalhes: 'contexto',
      status: 'pendente'
    });
  });

  it('só com a data, devolve os valores padrão', () => {
    expect(normalizeEntry({ date: '2026-10-15' })).toEqual({
      date: '2026-10-15',
      slot: 1,
      ocasioes: [],
      objetivo: '',
      detalhes: '',
      status: 'pendente'
    });
  });

  it('respeita os limites de tamanho e mantém um status válido', () => {
    const entry = normalizeEntry({
      date: '2026-10-15',
      ocasioes: Array.from({ length: 12 }, (_, i) => `Data ${i + 1}`),
      objetivo: 'a'.repeat(250),
      detalhes: 'b'.repeat(700),
      status: 'agendado'
    });
    expect(entry?.ocasioes).toHaveLength(ENTRY_LIMITS.ocasioes);
    expect(entry?.objetivo).toHaveLength(ENTRY_LIMITS.objetivo);
    expect(entry?.detalhes).toHaveLength(ENTRY_LIMITS.detalhes);
    expect(entry?.status).toBe('agendado');
  });

  it('devolve null quando a data é inválida ou a entrada não é um objeto', () => {
    expect(normalizeEntry({ date: '2026-02-30' })).toBeNull();
    expect(normalizeEntry({})).toBeNull();
    expect(normalizeEntry(null)).toBeNull();
    expect(normalizeEntry('2026-10-15')).toBeNull();
    expect(normalizeEntry(5)).toBeNull();
  });
});

describe('T-03 lista normalizada', () => {
  it('a última entrada de cada data e posição vence, em ordem cronológica', () => {
    const list = normalizeEntries([
      { date: '2026-10-16', ocasioes: ['B'] },
      { date: '2026-10-15', slot: 2, ocasioes: ['C'] },
      { date: '2026-10-15', ocasioes: ['A'] },
      { date: '2026-10-15', ocasioes: ['A2'] },
      'lixo',
      { date: '2026-02-30' }
    ]);
    expect(list.map((e) => [e.date, e.slot, e.ocasioes[0]])).toEqual([
      ['2026-10-15', 1, 'A2'],
      ['2026-10-15', 2, 'C'],
      ['2026-10-16', 1, 'B']
    ]);
  });

  it('o que não é lista vira lista vazia', () => {
    expect(normalizeEntries(null)).toEqual([]);
    expect(normalizeEntries({ date: '2026-10-15' })).toEqual([]);
  });
});

describe('T-04 texto colado', () => {
  const texto = [
    '15 de outubro -> postar para engajamento',
    'Dia do professor',
    '- Dia da escola',
    '',
    '16 de outubro. Dia da ciência e tecnologia',
    '24/10 - aniversário de Manaus',
    '30 de fevereiro',
    'Linha solta'
  ].join('\n');

  it('lê objetivo após a seta e data comemorativa após ponto ou hífen', () => {
    const { entries, problems } = parseCalendarText(texto, 2026);
    expect(entries).toEqual([
      {
        date: '2026-10-15',
        slot: 1,
        ocasioes: ['Dia do professor', 'Dia da escola'],
        objetivo: 'Postar para engajamento',
        detalhes: '',
        status: 'pendente'
      },
      {
        date: '2026-10-16',
        slot: 1,
        ocasioes: ['Dia da ciência e tecnologia'],
        objetivo: '',
        detalhes: '',
        status: 'pendente'
      },
      {
        date: '2026-10-24',
        slot: 1,
        ocasioes: ['Aniversário de Manaus'],
        objetivo: '',
        detalhes: '',
        status: 'pendente'
      }
    ]);
    expect(problems).toEqual(['Data inválida ignorada: "30 de fevereiro".', 'Linha ignorada (sem data antes): "Linha solta".']);
  });

  it('a mesma data duas vezes vira o 2º post e a terceira é descartada com aviso', () => {
    const { entries, problems } = parseCalendarText(
      ['15 de outubro', '15 de outubro -> segundo', '15 de outubro -> terceiro'].join('\n'),
      2026
    );
    expect(entries.map((e) => [e.date, e.slot, e.objetivo])).toEqual([
      ['2026-10-15', 1, ''],
      ['2026-10-15', 2, 'Segundo']
    ]);
    expect(problems).toEqual(['15 de outubro aparece mais de 2 vezes; só os 2 primeiros entram.']);
  });

  it('entende mês sem acento, quebra de linha do Windows e ordena o resultado', () => {
    const { entries } = parseCalendarText('5 de marco -> x\r\n1 de janeiro', 2026);
    expect(entries.map((e) => e.date)).toEqual(['2026-01-01', '2026-03-05']);
  });
});

describe('T-05 calendário visual', () => {
  it('formatDay escreve o dia por extenso, com ou sem ano, e devolve o texto original se for inválido', () => {
    expect(formatDay('2026-10-15')).toBe('15 de outubro');
    expect(formatDay('2026-10-15', true)).toBe('15 de outubro de 2026');
    expect(formatDay('lixo')).toBe('lixo');
  });

  it('weekdayOf devolve o dia da semana abreviado ou texto vazio', () => {
    expect(weekdayOf('2026-12-25')).toBe('sex');
    expect(weekdayOf('lixo')).toBe('');
  });

  it('monthWeeks monta semanas de domingo a sábado, com null fora do mês', () => {
    const weeks = monthWeeks(2026, 11);
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeks[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
  });
});
