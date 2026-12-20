import { describe, expect, it } from 'vitest';
import { EMPTY_BUSINESS } from '@/lib/business/types';
import { allDone, businessFilled, nextStep, type StepsDone } from './onboarding';

const done: StepsDone = { marca: true, ficha: false, instagram: false, post: false };

describe('comece por aqui', () => {
  it('a ficha em branco não conta como feita', () => {
    expect(businessFilled(EMPTY_BUSINESS)).toBe(false);
    expect(businessFilled({ ...EMPTY_BUSINESS, produtos: [{ nome: ' ', preco: '' }] })).toBe(false);
    expect(businessFilled({ ...EMPTY_BUSINESS, publico: 'Contadores' })).toBe(true);
  });

  it('o próximo passo é o pendente depois do atual, dando a volta', () => {
    expect(nextStep(done, 'ficha')?.key).toBe('instagram');
    expect(nextStep({ ...done, ficha: true, post: true }, 'instagram')).toBeNull();
    expect(nextStep({ ...done, instagram: true, post: true }, 'instagram')?.key).toBe('ficha');
    expect(nextStep(done)?.key).toBe('ficha');
  });

  it('o que não foi conferido não é feito nem pendente', () => {
    const unknown: StepsDone = { marca: null, ficha: null, instagram: null, post: null };
    expect(nextStep(unknown)).toBeNull();
    expect(allDone(unknown)).toBe(false);
  });
});
