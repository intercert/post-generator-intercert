import { describe, expect, it } from 'vitest';
import { isDateMarker } from '@/lib/calendar';
import { rotateFormats } from './format-rotation';
import type { SuggestionFormat } from './suggestion-format';
import { dayCapacity } from './strategist';

const list = (...formats: SuggestionFormat[]) => formats.map((formato, i) => ({ date: `2027-01-${String(i + 1).padStart(2, '0')}`, formato }));

describe('rotateFormats', () => {
  it('nunca repete o formato em seguida e usa os quatro', () => {
    const out = rotateFormats(list('feed', 'feed', 'feed', 'feed', 'feed', 'feed'));
    expect(out.every((p, i) => i === 0 || p.formato !== out[i - 1].formato)).toBe(true);
    expect(new Set(out.map((p) => p.formato)).size).toBe(4);
  });

  it('o que já alterna fica como a IA propôs', () => {
    const original = list('reel', 'story', 'feed', 'carrossel');
    expect(rotateFormats(original)).toEqual(original);
  });
});

describe('data comemorativa', () => {
  const marker = { date: '2027-01-05', slot: 1 as const, ocasioes: ['Dia do Contador'], objetivo: '', detalhes: '', status: 'pendente' as const };

  it('não ocupa vaga: o dia aceita o par', () => {
    expect(isDateMarker(marker)).toBe(true);
    expect(dayCapacity('2027-01', [marker], '2027-01-01', 2).get('2027-01-05')).toBe(2);
    expect(isDateMarker({ ...marker, objetivo: 'engajar' })).toBe(false);
  });
});
