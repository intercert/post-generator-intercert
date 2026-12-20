import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand';
import { memoryBusinessRepo } from '@/lib/business/repo';
import { businessText } from '@/lib/business/text';
import { EMPTY_BUSINESS, type BusinessProfile } from '@/lib/business/types';
import { parseBusiness } from '@/lib/business/validate';
import { inventsData, inventsDiscount, sourcesOf } from '@/lib/strategy/guard';
import { buildStrategyUser } from '@/lib/strategy/prompt';
import { buildVideoUser } from '@/lib/video/prompt';

const NOW = new Date('2026-12-19T12:00:00Z');
const ficha: BusinessProfile = {
  ...EMPTY_BUSINESS,
  produtos: [{ nome: 'Certificado A1', preco: '150' }],
  descontos: [
    { descricao: '10% na renovação', validade: '2026-12-31' },
    { descricao: '50% de inauguração', validade: '2026-01-31' }
  ],
  site: 'https://exemplo.com.br/loja',
  nuncaDizer: 'que custa R$ 1 ou que é grátis'
};

describe('businessText', () => {
  it('ficha vazia não gera texto', () => {
    expect(businessText(EMPTY_BUSINESS, NOW)).toBe('');
  });

  it('leva preço, desconto vigente e proibição; desconto vencido fica de fora', () => {
    const text = businessText(ficha, NOW);
    expect(text).toContain('Certificado A1: R$ 150');
    expect(text).toContain('10% na renovação (até 31/12/2026)');
    expect(text).toContain('Nunca dizer');
    expect(text).not.toContain('inauguração');
  });
});

describe('trava contra dado inventado', () => {
  const s = sourcesOf({ intencao: 'Vender mais' }, DEFAULT_BRAND, businessText(ficha, NOW));

  it('aceita o que está na ficha', () => {
    expect(inventsData('Por R$ 150, com 10% de desconto até 31/12/2026: https://exemplo.com.br/loja', s)).toBe(false);
    expect(inventsDiscount('com desconto', s)).toBe(false);
  });

  it('recusa o que só aparece no "nunca dizer" ou no desconto vencido', () => {
    expect(inventsData('só R$ 1', s)).toBe(true);
    expect(inventsData('50% off', s)).toBe(true);
  });

  it('sem ficha continua recusando', () => {
    expect(inventsData('R$ 150', sourcesOf({ intencao: 'Vender mais' }, DEFAULT_BRAND))).toBe(true);
  });
});

describe('prompts', () => {
  it('sem ficha ficam iguais; com ficha ela vai ao fim', () => {
    const brief = { intencao: 'Vender' };
    expect(buildStrategyUser(brief, DEFAULT_BRAND, '', '')).toBe(buildStrategyUser(brief, DEFAULT_BRAND));
    expect(buildStrategyUser(brief, DEFAULT_BRAND, 'MEMÓRIA', 'FICHA').endsWith('\n\nMEMÓRIA\n\nFICHA')).toBe(true);
    expect(buildVideoUser({ pedido: 'x' }, DEFAULT_BRAND, undefined, 'FICHA').endsWith('\n\nFICHA')).toBe(true);
  });
});

describe('validação e repositório', () => {
  it('descarta linhas vazias e recusa data que não existe', () => {
    expect(parseBusiness({ produtos: [{ nome: ' ', preco: '' }] }).produtos).toEqual([]);
    expect(() => parseBusiness({ descontos: [{ descricao: 'x', validade: '2026-02-30' }] })).toThrow('data válida');
    expect(() => parseBusiness(null)).toThrow();
  });

  it('cada empresa só vê a própria ficha', async () => {
    const repo = memoryBusinessRepo();
    await repo.save('a', ficha);
    expect(await repo.find('a')).toEqual(ficha);
    expect(await repo.find('b')).toEqual(EMPTY_BUSINESS);
  });
});
