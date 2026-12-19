// Teto mensal de gasto com IA: situação, validação do pedido e o bloqueio no ponto central, com o banco simulado.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findUnique: vi.fn(), aggregate: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ aiSpendLimit: { findUnique: h.findUnique }, aiUsage: { aggregate: h.aggregate } }) }));

import { ApiError } from '@/lib/api-error';
import { monthlyStatus, parseMonthlyLimitInput, startOfMonthSaoPaulo } from './budget';
import { assertWithinDailyBudget } from './budget-guard';
import { completeText, type Runner } from './complete';

const spend = (usd: number) => h.aggregate.mockResolvedValue({ _sum: { costMicroUsd: usd * 1_000_000 } });
const limit = (cents: number | null) => h.findUnique.mockResolvedValue({ monthlyLimitCents: cents, alertPct: 80 });
const check = () => assertWithinDailyBudget('empresa', { limitUsd: null, now: () => new Date('2026-12-19T12:00:00Z') });

beforeEach(() => {
  h.findUnique.mockReset().mockResolvedValue(null);
  h.aggregate.mockReset();
  spend(0);
});

describe('monthlyStatus', () => {
  it('separa sem limite, ok, perto e atingido', () => {
    const at = (spent: number) => monthlyStatus(spent, { limitUsd: 10, alertPct: 80 }).level;
    expect(monthlyStatus(99, { limitUsd: null, alertPct: 80 }).level).toBe('sem_limite');
    expect([at(7.99), at(8), at(10), at(12)]).toEqual(['ok', 'perto', 'atingido', 'atingido']);
  });

  it('o mês começa à meia-noite de São Paulo', () => {
    expect(startOfMonthSaoPaulo(new Date('2026-12-01T02:00:00Z')).toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(startOfMonthSaoPaulo(new Date('2026-12-01T03:00:00Z')).toISOString()).toBe('2026-12-01T03:00:00.000Z');
  });
});

describe('parseMonthlyLimitInput', () => {
  it('aceita vírgula, vazio remove e o percentual padrão é 80', () => {
    expect(parseMonthlyLimitInput({ limitUsd: '12,50' })).toEqual({ limitUsd: 12.5, alertPct: 80 });
    expect(parseMonthlyLimitInput({ limitUsd: '', alertPct: '50' })).toEqual({ limitUsd: null, alertPct: 50 });
    expect(parseMonthlyLimitInput({ limitUsd: null })).toEqual({ limitUsd: null, alertPct: 80 });
  });

  it('recusa corpo sem limite, valor inválido e percentual fora de 1 a 100', () => {
    for (const body of [{}, { limitUsd: -1 }, { limitUsd: 0 }, { limitUsd: 'dez' }, { limitUsd: true }, { limitUsd: 5, alertPct: 0 }, { limitUsd: 5, alertPct: 101 }, { limitUsd: 5, alertPct: 1.5 }]) {
      expect(parseMonthlyLimitInput(body)).toHaveProperty('error');
    }
  });
});

describe('bloqueio pelo teto mensal', () => {
  it('recusa com 429 quando o gasto do mês chega ao limite da empresa', async () => {
    limit(500);
    spend(5);
    const error = await check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).message).toContain('US$ 5,00');
    expect(h.aggregate.mock.calls[0][0].where).toEqual({ workspaceId: 'empresa', createdAt: { gte: new Date('2026-12-01T03:00:00Z') } });
  });

  it('abaixo do limite passa; sem limite nem soma o gasto', async () => {
    limit(500);
    spend(4.99);
    await expect(check()).resolves.toBeUndefined();
    h.aggregate.mockClear();
    limit(null);
    await expect(check()).resolves.toBeUndefined();
    expect(h.aggregate).not.toHaveBeenCalled();
  });

  it('se a consulta falhar, deixa passar e registra só o nome do erro', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    h.findUnique.mockRejectedValue(new TypeError('senha secreta no endereço'));
    await expect(check()).resolves.toBeUndefined();
    expect(warn.mock.calls[0]).toEqual(['Não foi possível conferir o teto mensal de IA:', 'TypeError']);
    warn.mockRestore();
  });

  it('completeText não chama nenhuma IA com o limite atingido', async () => {
    limit(100);
    spend(2);
    const runner = vi.fn<Runner>();
    const call = completeText(
      { task: 'revisao-marca', provider: 'gemini', system: 's', user: 'u', workspaceId: 'empresa' },
      { runners: { openai: runner, gemini: runner, claude: runner }, configured: { openai: true, gemini: true, claude: true } }
    );
    await expect(call).rejects.toMatchObject({ status: 429 });
    expect(runner).not.toHaveBeenCalled();
  });
});
