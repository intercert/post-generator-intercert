import { describe, expect, it } from 'vitest';
import { estimateCostUsd, estimateImageCostUsd, fromMicroUsd, IMAGE_PRICES_USD, TEXT_PRICES_USD_PER_MILLION, toMicroUsd } from './pricing';

describe('estimateCostUsd', () => {
  it('multiplica os tokens pelo preço por milhão de entrada e de saída', () => {
    // gpt-4o-mini: US$ 0,15 e US$ 0,60 por milhão
    expect(estimateCostUsd('gpt-4o-mini', 1_000_000, 1_000_000)).toBeCloseTo(0.75, 10);
    expect(estimateCostUsd('gpt-4o-mini', 2000, 500)).toBeCloseTo((2000 * 0.15 + 500 * 0.6) / 1_000_000, 12);
  });

  it('devolve null (nunca zero) para modelo desconhecido', () => {
    expect(estimateCostUsd('modelo-que-nao-existe', 100, 100)).toBeNull();
    expect(estimateCostUsd('constructor', 100, 100)).toBeNull();
    expect(estimateCostUsd('desconhecido', 100, 100)).toBeNull();
  });

  it('devolve null quando falta qualquer contagem de tokens', () => {
    expect(estimateCostUsd('gpt-4o-mini', null, 10)).toBeNull();
    expect(estimateCostUsd('gpt-4o-mini', 10, null)).toBeNull();
    expect(estimateCostUsd('gpt-4o-mini', undefined, undefined)).toBeNull();
    expect(estimateCostUsd('gpt-4o-mini', Number.NaN, 1)).toBeNull();
  });

  it('zero token conhecido custa zero de verdade', () => {
    expect(estimateCostUsd('gpt-4o-mini', 0, 0)).toBe(0);
  });

  it('conhece todos os modelos de texto usados pelo painel', () => {
    for (const model of ['gpt-4o-mini', 'claude-sonnet-5-5', 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']) {
      expect(TEXT_PRICES_USD_PER_MILLION[model], model).toBeDefined();
      expect(estimateCostUsd(model, 1000, 1000), model).toBeGreaterThan(0);
    }
  });
});

describe('estimateImageCostUsd', () => {
  it('usa o preço do modelo e multiplica pela quantidade', () => {
    expect(estimateImageCostUsd('openai', 'dall-e-3', 1)).toBe(IMAGE_PRICES_USD['dall-e-3']);
    expect(estimateImageCostUsd('openai', 'dall-e-3', 3)).toBeCloseTo(IMAGE_PRICES_USD['dall-e-3'] * 3, 10);
  });

  it('cai para o preço do provedor quando o modelo não está na tabela', () => {
    expect(estimateImageCostUsd('gemini', 'modelo-novo-de-imagem', 1)).toBeGreaterThan(0);
  });

  it('devolve null sem preço do modelo nem do provedor, ou com quantidade inválida', () => {
    expect(estimateImageCostUsd('claude', 'qualquer', 1)).toBeNull();
    expect(estimateImageCostUsd('openai', 'dall-e-3', 0)).toBeNull();
    expect(estimateImageCostUsd('openai', 'dall-e-3', 1.5)).toBeNull();
  });
});

describe('micro-dólares', () => {
  it('converte ida e volta e preserva null', () => {
    expect(toMicroUsd(0.00015)).toBe(150);
    expect(toMicroUsd(null)).toBeNull();
    expect(toMicroUsd(0)).toBe(0);
    expect(fromMicroUsd(150)).toBeCloseTo(0.00015, 12);
  });
});
