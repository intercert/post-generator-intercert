import { describe, expect, it } from 'vitest';
import { formatDay, formatMoney, formatRate, formatSum, moneyToInput, nextActionText, parseMoneyInput, plural } from './lead-view';

describe('valor', () => {
  it('formata em reais e deixa nulo como nulo', () => {
    expect(formatMoney(150050)).toBe('R$ 1.500,50');
    expect(formatMoney(0)).toBe('R$ 0,00');
    expect(formatMoney(null)).toBeNull();
    expect(formatSum(null)).toBe('Sem dado');
    expect(formatSum(0)).toBe('R$ 0,00');
  });
  it('lê o que o dono digita', () => {
    expect(parseMoneyInput('')).toEqual({ ok: true, centavos: null });
    expect(parseMoneyInput('1500')).toEqual({ ok: true, centavos: 150000 });
    expect(parseMoneyInput('1.500,50')).toEqual({ ok: true, centavos: 150050 });
    expect(parseMoneyInput('R$ 1.500,5')).toEqual({ ok: true, centavos: 150050 });
    expect(parseMoneyInput('1500.50')).toEqual({ ok: true, centavos: 150050 });
    expect(parseMoneyInput('1.500')).toEqual({ ok: true, centavos: 150000 });
    expect(parseMoneyInput('0')).toEqual({ ok: true, centavos: 0 });
    expect(parseMoneyInput('0,10')).toEqual({ ok: true, centavos: 10 });
  });
  it('recusa letras, negativo, mais de duas casas e valor enorme', () => {
    for (const bad of ['abc', '12,345', '-5', '1,2,3', '10 mil']) expect(parseMoneyInput(bad).ok).toBe(false);
    expect(parseMoneyInput('99999999999')).toMatchObject({ ok: false, message: expect.stringContaining('máximo') });
  });
  it('devolve ao campo no mesmo formato', () => {
    expect(moneyToInput(null)).toBe('');
    expect(moneyToInput(150000)).toBe('1500');
    expect(moneyToInput(150050)).toBe('1500,50');
    expect(moneyToInput(5)).toBe('0,05');
    expect(parseMoneyInput(moneyToInput(150005))).toEqual({ ok: true, centavos: 150005 });
  });
});

describe('texto', () => {
  it('formata o dia, curto ou completo', () => {
    expect(formatDay('2026-12-17')).toBe('17/12/2026');
    expect(formatDay('2026-12-17', true)).toBe('17/12');
    expect(formatDay(null)).toBeNull();
    expect(formatDay('2026-02-31')).toBeNull();
  });
  it('frase da próxima ação', () => {
    expect(nextActionText('Ligar', '2026-12-10', 'vencida')).toBe('Ligar, 10/12 (atrasada)');
    expect(nextActionText('Ligar', '2026-12-17', 'hoje')).toBe('Ligar, hoje');
    expect(nextActionText('Ligar', '2026-12-20', 'proxima')).toBe('Ligar, 20/12');
    expect(nextActionText('Ligar', null, null)).toBe('Ligar');
    expect(nextActionText(null, '2026-12-20', 'proxima')).toBe('Ação em 20/12');
    expect(nextActionText(null, null, null)).toBeNull();
  });
  it('taxa e plural', () => {
    expect(formatRate(null)).toBe('Sem dado');
    expect(formatRate(0)).toBe('0%');
    expect(plural(1, 'lead', 'leads')).toBe('1 lead');
    expect(plural(0, 'lead', 'leads')).toBe('0 leads');
  });
});
