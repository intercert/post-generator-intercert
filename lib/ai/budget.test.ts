import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { assertWithinDailyBudget } from './budget-guard';
import { budgetMessage, checkBudget, dayKeySaoPaulo, monthlyStatus, parseDailyLimit, startOfDaySaoPaulo } from './budget';

describe('parseDailyLimit', () => {
  it('lê número positivo, com ponto ou vírgula', () => {
    expect(parseDailyLimit('5')).toBe(5);
    expect(parseDailyLimit(' 2,5 ')).toBe(2.5);
    expect(parseDailyLimit('0.75')).toBe(0.75);
  });
  it('sem variável, vazia, zero, negativa ou texto: sem teto', () => {
    for (const raw of [undefined, '', '  ', '0', '-3', 'abc', 'Infinity']) expect(parseDailyLimit(raw), String(raw)).toBeNull();
  });
});

describe('checkBudget', () => {
  it('sem teto, sempre pode', () => {
    expect(checkBudget({ spentTodayUsd: 9999, limitUsd: null })).toEqual({ ok: true, remainingUsd: null });
  });
  it('abaixo do teto pode e diz quanto resta', () => {
    expect(checkBudget({ spentTodayUsd: 1.5, limitUsd: 5 })).toEqual({ ok: true, remainingUsd: 3.5 });
  });
  it('no teto ou acima, recusa', () => {
    expect(checkBudget({ spentTodayUsd: 5, limitUsd: 5 })).toEqual({ ok: false, remainingUsd: 0 });
    expect(checkBudget({ spentTodayUsd: 7, limitUsd: 5 }).ok).toBe(false);
  });
});

describe('dia de São Paulo', () => {
  it('o dia começa às 03:00 UTC', () => {
    expect(startOfDaySaoPaulo(new Date('2026-12-17T15:30:00Z')).toISOString()).toBe('2026-12-17T03:00:00.000Z');
  });
  it('antes das 03:00 UTC ainda é o dia anterior em São Paulo', () => {
    expect(startOfDaySaoPaulo(new Date('2026-12-17T02:59:00Z')).toISOString()).toBe('2026-12-16T03:00:00.000Z');
    expect(dayKeySaoPaulo(new Date('2026-12-17T02:59:00Z'))).toBe('2026-12-16');
    expect(dayKeySaoPaulo(new Date('2026-12-17T03:00:00Z'))).toBe('2026-12-17');
  });
  it('a mensagem de recusa está em português e cita o teto', () => {
    expect(budgetMessage(5)).toContain('US$ 5,00');
  });
});

const semTeto = async () => monthlyStatus(0, { limitUsd: null, alertPct: 80 });

describe('assertWithinDailyBudget', () => {
  it('sem teto não consulta o gasto', async () => {
    const spent = vi.fn(async () => 100);
    await expect(assertWithinDailyBudget(undefined, { limitUsd: null, spentTodayUsd: spent, monthly: semTeto })).resolves.toBeUndefined();
    expect(spent).not.toHaveBeenCalled();
  });
  it('abaixo do teto deixa passar', async () => {
    await expect(assertWithinDailyBudget('w', { limitUsd: 5, spentTodayUsd: async () => 1, monthly: semTeto })).resolves.toBeUndefined();
  });
  it('passou do teto: ApiError 429 em português', async () => {
    const error = await assertWithinDailyBudget('w', { limitUsd: 5, spentTodayUsd: async () => 5.2, monthly: semTeto }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).message).toContain('teto diário');
  });
  it('se o gasto não puder ser lido, não trava o pedido', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(assertWithinDailyBudget('w', { limitUsd: 5, spentTodayUsd: async () => Promise.reject(new Error('banco com senha secreta')), monthly: semTeto })).resolves.toBeUndefined();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('senha secreta');
    warn.mockRestore();
  });
});
