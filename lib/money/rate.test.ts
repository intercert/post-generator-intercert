import { afterEach, describe, expect, it } from 'vitest';
import { formatUsd } from '@/lib/ai/usage-view';
import { parsePtax, setUsdRate, usdTextToBrl } from '@/lib/money/rate';

describe('custos em reais', () => {
  afterEach(() => setUsdRate(null));

  it('lê a cotação do Banco Central e recusa resposta ruim', () => {
    expect(parsePtax([{ data: '18/12/2026', valor: '5.2000' }])).toEqual({ valor: 5.2, data: '18/12/2026' });
    expect(parsePtax([{ data: '18/12/2026', valor: 'x' }])).toBeNull();
    expect(parsePtax({})).toBeNull();
  });

  it('converte só quando há cotação', () => {
    expect(formatUsd(2)).toBe('US$ 2,00');
    setUsdRate({ valor: 5, data: '18/12/2026' });
    expect(formatUsd(2)).toBe('R$ 10,00');
    expect(usdTextToBrl('cerca de US$ 0,04 (até US$ 0,08)')).toBe('cerca de R$ 0,20 (até R$ 0,40)');
  });
});
