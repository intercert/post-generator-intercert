import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand';
import { parseTrafficBrief } from './brief';
import { estimate, parseNumber } from './calc';
import { NOTICE_AI_INVALID, generateTrafficPlan, planDeterministic, validateTrafficPlan } from './generate';

const brief = { anunciar: 'Certificado digital A1', verba: 600, preco: 150, regiao: 'Campinas' };

describe('calculadora', () => {
  it('estima cliques, contatos, vendas e retorno', () => {
    const e = estimate({ verba: 600, preco: 150, margem: 40 }, { cpc: 1.5, taxaContato: 10, taxaVenda: 20 });
    expect(e).toMatchObject({ verbaDiaria: 20, cliques: 400, contatos: 40, vendas: 8, receita: 1200, ganhoPorVenda: 60, vendasParaSePagar: 10, retorno: -120 });
  });

  it('sem margem usa o preço inteiro', () => {
    expect(estimate({ verba: 600, preco: 150 }, { cpc: 1.5, taxaContato: 10, taxaVenda: 20 })).toMatchObject({ vendasParaSePagar: 4, retorno: 600 });
  });

  it('recusa zero e taxa acima de 100', () => {
    expect(estimate({ verba: 600, preco: 150 }, { cpc: 0, taxaContato: 10, taxaVenda: 20 })).toBeNull();
    expect(estimate({ verba: 600, preco: 150 }, { cpc: 1, taxaContato: 101, taxaVenda: 20 })).toBeNull();
  });

  it('lê números em português', () => {
    expect(['1.500,50', 'R$ 1.500', '1.5', '10%', '0', 'abc'].map(parseNumber)).toEqual([1500.5, 1500, 1.5, 10, null, null]);
  });
});

describe('pedido', () => {
  it('aceita o pedido e a margem opcional', () => {
    expect(parseTrafficBrief({ ...brief, verba: '600', preco: '150,00', margem: '' })).toEqual(brief);
    expect(parseTrafficBrief({ ...brief, margem: '40' }).margem).toBe(40);
  });

  it.each([
    [{ anunciar: ' ' }, 'anunciar'],
    [{ verba: '-1' }, 'verba'],
    [{ preco: 'x' }, 'preço'],
    [{ regiao: '' }, 'região'],
    [{ margem: '120' }, 'margem']
  ])('recusa %o', (patch, word) => {
    expect(() => parseTrafficBrief({ ...brief, ...patch })).toThrow(word);
  });
});

describe('plano', () => {
  const good = planDeterministic(brief);

  it('o modelo passa na própria conferência', () => {
    expect(validateTrafficPlan(good, brief, DEFAULT_BRAND)).not.toBeNull();
  });

  it('recusa preço ou desconto inventado no anúncio e divisão que não soma 100', () => {
    const ad = (texto: string) => ({ ...good, anuncios: [{ ...good.anuncios[0], texto }, ...good.anuncios.slice(1)] });
    expect(validateTrafficPlan(ad('Só R$ 99!'), brief, DEFAULT_BRAND)).toBeNull();
    expect(validateTrafficPlan(ad('Compre com desconto.'), brief, DEFAULT_BRAND)).toBeNull();
    expect(validateTrafficPlan({ ...good, divisao: [good.divisao[0]] }, brief, DEFAULT_BRAND)).toBeNull();
  });

  it('usa a tarefa plano-trafego e cai no modelo quando a resposta não serve', async () => {
    const complete = vi.fn().mockResolvedValue({ text: '{}' });
    const out = await generateTrafficPlan({ brief, brand: DEFAULT_BRAND, complete, provider: 'gemini' });
    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ task: 'plano-trafego', json: true }));
    expect(out.origem).toBe('modelo');
    expect(out.plano.avisos[0]).toBe(NOTICE_AI_INVALID);
  });
});
