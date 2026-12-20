import { describe, expect, it } from 'vitest';
import { parseDemoMode, serializeDemoMode } from './demo';

describe('parseDemoMode', () => {
  it('desliga por padrão e liga só com "on"', () => {
    expect(parseDemoMode(null)).toBe(false);
    expect(parseDemoMode(undefined)).toBe(false);
    expect(parseDemoMode('off')).toBe(false);
    expect(parseDemoMode('qualquer coisa')).toBe(false);
    expect(parseDemoMode('on')).toBe(true);
  });

  it('serializa e lê de volta', () => {
    expect(parseDemoMode(serializeDemoMode(false))).toBe(false);
    expect(parseDemoMode(serializeDemoMode(true))).toBe(true);
  });
});
