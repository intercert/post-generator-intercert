import { describe, expect, it } from 'vitest';
import { formatUsd, parsePeriod, periodStart, summarizeUsage, type UsageRow } from './usage-view';

const NOW = new Date('2026-12-17T15:00:00Z'); // 12:00 em São Paulo

const row = (over: Partial<UsageRow> = {}): UsageRow => ({
  task: 'texto-post',
  provider: 'openai',
  model: 'gpt-4o-mini',
  inputTokens: 1000,
  outputTokens: 200,
  costMicroUsd: 270,
  ms: 900,
  ok: true,
  createdAt: new Date('2026-12-17T14:00:00Z'),
  ...over
});

describe('parsePeriod e periodStart', () => {
  it('aceita os três períodos e usa 30 dias para o resto', () => {
    expect(parsePeriod('7d')).toBe('7d');
    expect(parsePeriod('90d')).toBe('90d');
    expect(parsePeriod('1y')).toBe('30d');
    expect(parsePeriod(null)).toBe('30d');
  });
  it('o período de 7 dias começa no início do dia de São Paulo de seis dias atrás', () => {
    expect(periodStart('7d', NOW).toISOString()).toBe('2026-12-11T03:00:00.000Z');
  });
});

describe('summarizeUsage', () => {
  const rows: UsageRow[] = [
    row(),
    row({ task: 'imagem-post', provider: 'gemini', model: 'gemini-3.1-flash-image', inputTokens: null, outputTokens: null, costMicroUsd: 40_000 }),
    row({ task: 'texto-post', ok: false, inputTokens: null, outputTokens: null, costMicroUsd: null }),
    row({ task: 'analise-marca', model: 'modelo-novo', costMicroUsd: null, createdAt: new Date('2026-12-15T12:00:00Z') }),
    row({ createdAt: new Date('2026-10-01T12:00:00Z') }) // fora do período de 7 dias
  ];
  const s = summarizeUsage(rows, { period: '7d', now: NOW, limitUsd: 0.05 });

  it('soma só o que está no período', () => {
    expect(s.totals.calls).toBe(4);
    expect(s.totals.failures).toBe(1);
    expect(s.totals.costUsd).toBeCloseTo(0.04027, 8);
    expect(s.totals.inputTokens).toBe(2000);
  });

  it('agrupa por tarefa, da mais cara para a mais barata, com rótulo em português', () => {
    expect(s.byTask.map((g) => g.key)).toEqual(['imagem-post', 'texto-post', 'analise-marca']);
    expect(s.byTask[0].label).toBe('Imagem do post');
    const texto = s.byTask.find((g) => g.key === 'texto-post')!;
    expect(texto).toMatchObject({ calls: 2, failures: 1, withCost: 1 });
  });

  it('grupo sem nenhum custo estimado fica null ("Sem dado"), não zero', () => {
    expect(s.byTask.find((g) => g.key === 'analise-marca')!.costUsd).toBeNull();
    expect(formatUsd(null)).toBe('Sem dado');
  });

  it('agrupa por provedor', () => {
    expect(s.byProvider.map((g) => g.label)).toEqual(['Google Gemini', 'OpenAI']);
  });

  it('cobertura do OKR-4: das chamadas que deram certo, as que têm custo', () => {
    expect(s.coverage).toEqual({ registered: 4, succeeded: 3, withCost: 2, pct: 66.7 });
  });

  it('tem um item por dia do período, inclusive dias vazios, terminando hoje', () => {
    expect(s.byDay).toHaveLength(7);
    expect(s.byDay[0].day).toBe('2026-12-11');
    expect(s.byDay[6].day).toBe('2026-12-17');
    expect(s.byDay[3]).toMatchObject({ day: '2026-12-14', calls: 0, costUsd: 0 });
    expect(s.byDay[4]).toMatchObject({ day: '2026-12-15', calls: 1 });
  });

  it('o gasto de hoje e o teto: passou do teto quando o gasto alcança o limite', () => {
    expect(s.today.day).toBe('2026-12-17');
    expect(s.today.spentUsd).toBeCloseTo(0.04027, 8);
    expect(s.today.reached).toBe(false);
    expect(s.today.remainingUsd).toBeCloseTo(0.00973, 8);
    expect(summarizeUsage(rows, { period: '7d', now: NOW, limitUsd: 0.04 }).today.reached).toBe(true);
    expect(summarizeUsage(rows, { period: '7d', now: NOW, limitUsd: null }).today).toMatchObject({ limitUsd: null, remainingUsd: null, reached: false });
  });

  it('sem linhas, tudo zerado e sem cobertura calculável', () => {
    const empty = summarizeUsage([], { period: '30d', now: NOW, limitUsd: null });
    expect(empty.totals).toMatchObject({ calls: 0, costUsd: null });
    expect(empty.coverage.pct).toBeNull();
    expect(empty.byDay).toHaveLength(30);
  });

  it('aceita datas como texto (resposta já serializada)', () => {
    const out = summarizeUsage([row({ createdAt: '2026-12-17T14:00:00.000Z' })], { period: '7d', now: NOW, limitUsd: null });
    expect(out.totals.calls).toBe(1);
  });
});

describe('formatUsd', () => {
  it('mostra mais casas para custo minúsculo', () => {
    expect(formatUsd(0.00027)).toBe('US$ 0,00027');
    expect(formatUsd(0.1234)).toBe('US$ 0,1234');
    expect(formatUsd(12.5)).toBe('US$ 12,50');
    expect(formatUsd(0)).toBe('US$ 0,00');
  });
});
