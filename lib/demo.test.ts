import { describe, expect, it } from 'vitest';
import { parseDemoMode, serializeDemoMode } from './demo';

describe('parseDemoMode', () => {
  it('liga por padrão e desliga só com "off"', () => {
    expect(parseDemoMode(null)).toBe(true);
    expect(parseDemoMode(undefined)).toBe(true);
    expect(parseDemoMode('on')).toBe(true);
    expect(parseDemoMode('qualquer coisa')).toBe(true);
    expect(parseDemoMode('off')).toBe(false);
  });

  it('serializa e lê de volta', () => {
    expect(parseDemoMode(serializeDemoMode(false))).toBe(false);
    expect(parseDemoMode(serializeDemoMode(true))).toBe(true);
  });
});
