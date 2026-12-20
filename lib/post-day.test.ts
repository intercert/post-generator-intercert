import { describe, expect, it } from 'vitest';
import type { CalendarEntry, Slot } from './calendar';
import { entryForPost, isOccupied, nextFreeDay, relocate, replaceWarning, scheduleBlockMessage, slotForDate } from './post-day';

const entry = (date: string, slot: Slot, ocasioes: string[] = ['Natal']): CalendarEntry => ({
  date,
  slot,
  ocasioes,
  objetivo: '',
  detalhes: '',
  status: 'pendente'
});

const empty = { entries: [], postKeys: [] };

describe('dia do post', () => {
  it('conta o calendário e também o post salvo sem item', () => {
    expect(isOccupied({ entries: [entry('2026-12-21', 1)], postKeys: [] }, { date: '2026-12-21', slot: 1 })).toBe(true);
    expect(isOccupied({ entries: [], postKeys: ['2026-12-21:2'] }, { date: '2026-12-21', slot: 2 })).toBe(true);
    expect(isOccupied(empty, { date: '2026-12-21', slot: 1 })).toBe(false);
  });

  it('sugere o primeiro dia sem nada, inclusive virando o ano', () => {
    const occupancy = { entries: [entry('2026-12-30', 2)], postKeys: ['2026-12-31:1'] };
    expect(nextFreeDay(occupancy, '2026-12-30')).toEqual({ date: '2027-01-01', slot: 1 });
    expect(nextFreeDay(empty, '2026-12-20')).toEqual({ date: '2026-12-20', slot: 1 });
    expect(nextFreeDay(empty, '')).toBeNull();
  });

  it('escolhe a posição livre do dia, ou a 1ª com o dia cheio', () => {
    expect(slotForDate({ entries: [entry('2026-12-21', 1)], postKeys: [] }, '2026-12-21')).toBe(2);
    expect(slotForDate({ entries: [entry('2026-12-21', 1), entry('2026-12-21', 2)], postKeys: [] }, '2026-12-21')).toBe(1);
  });

  it('realoca para a outra posição e depois para o próximo dia livre', () => {
    const taken = { date: '2026-12-21', slot: 1 as const };
    expect(relocate({ entries: [entry('2026-12-21', 1)], postKeys: [] }, taken)).toEqual({ date: '2026-12-21', slot: 2 });
    expect(relocate({ entries: [entry('2026-12-21', 1), entry('2026-12-21', 2)], postKeys: [] }, taken)).toEqual({ date: '2026-12-22', slot: 1 });
  });

  it('monta o item do calendário e guarda o tema longo nos detalhes', () => {
    expect(entryForPost({ date: '2026-12-21', slot: 1 }, '  Renovação\nde certificado ', 'vender')).toMatchObject({
      ocasioes: ['Renovação de certificado'],
      objetivo: 'vender',
      detalhes: '',
      status: 'gerado'
    });
    const long = 'a'.repeat(200);
    const made = entryForPost({ date: '2026-12-21', slot: 1 }, long, '');
    expect(made.ocasioes[0]).toHaveLength(120);
    expect(made.detalhes).toBe(long);
  });

  it('só pergunta quando a posição está ocupada e diz o que se perde', () => {
    const target = { date: '2026-12-21', slot: 1 as const };
    expect(replaceWarning(empty, target)).toBeNull();
    expect(replaceWarning({ entries: [entry('2026-12-21', 1)], postKeys: [] }, target)).toContain('("Natal")');
    expect(replaceWarning({ entries: [], postKeys: ['2026-12-21:1'] }, target)).toContain('salvas serão substituídas');
  });

  it('explica o bloqueio do post agendado', () => {
    const text = scheduleBlockMessage({ date: '2026-12-21', slot: 2 }, { quando: null });
    expect(text).toContain('2º post de 21 de dezembro de 2026');
    expect(text).toContain('Nada foi gerado');
  });
});
