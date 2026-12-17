import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '@/lib/rate-limit';

describe('createRateLimiter', () => {
  it('deixa passar até o máximo e recusa o excedente, por chave', () => {
    const limiter = createRateLimiter({ windowMs: 1000, max: 3, now: () => 0 });
    expect([1, 2, 3, 4].map(() => limiter.hit('a'))).toEqual([true, true, true, false]);
    expect(limiter.hit('b')).toBe(true);
  });

  it('a janela desliza: depois do tempo, a chave volta a passar', () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 1, now: () => now });
    expect(limiter.hit('a')).toBe(true);
    expect(limiter.hit('a')).toBe(false);
    now = 1001;
    expect(limiter.hit('a')).toBe(true);
  });

  it('count não registra tentativa', () => {
    const limiter = createRateLimiter({ windowMs: 1000, max: 2, now: () => 0 });
    limiter.hit('a');
    expect(limiter.count('a')).toBe(1);
    expect(limiter.count('a')).toBe(1);
    expect(limiter.count('nunca')).toBe(0);
  });

  it('a memória tem teto: passando do máximo de chaves, as mais antigas saem', () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 10_000, max: 5, maxKeys: 3, now: () => ++now });
    for (const key of ['a', 'b', 'c', 'd', 'e']) limiter.hit(key);
    expect(limiter.count('a')).toBe(0);
    expect(limiter.count('e')).toBe(1);
  });
});
