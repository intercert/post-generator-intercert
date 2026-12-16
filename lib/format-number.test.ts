import { describe, expect, it } from 'vitest';
import { formatCompact, formatDelta, formatInt, formatPercent } from './format-number';

describe('formatInt', () => {
  it('usa o ponto de milhar', () => {
    expect(formatInt(3940)).toBe('3.940');
    expect(formatInt(212)).toBe('212');
  });
});

describe('formatCompact', () => {
  it('abrevia a partir de 5 mil', () => {
    expect(formatCompact(14800)).toBe('14,8 mil');
    expect(formatCompact(7600)).toBe('7,6 mil');
    expect(formatCompact(48200)).toBe('48,2 mil');
  });

  it('mantém o número inteiro abaixo de 5 mil', () => {
    expect(formatCompact(1240)).toBe('1.240');
    expect(formatCompact(942)).toBe('942');
  });

  it('tira o ,0 e usa "mi" a partir de um milhão', () => {
    expect(formatCompact(20000)).toBe('20 mil');
    expect(formatCompact(1_200_000)).toBe('1,2 mi');
  });
});

describe('formatDelta', () => {
  it('põe o sinal de mais só nos positivos', () => {
    expect(formatDelta(12)).toBe('+12%');
    expect(formatDelta(-4)).toBe('-4%');
    expect(formatDelta(0)).toBe('0%');
  });
});

describe('formatPercent', () => {
  it('usa vírgula e uma casa', () => {
    expect(formatPercent(34.1)).toBe('34,1%');
    expect(formatPercent(98)).toBe('98,0%');
  });
});
