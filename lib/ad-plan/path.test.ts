import { describe, expect, it } from 'vitest';
import type { ResultRow } from '@/lib/capture/types';
import { parseReais, saleRoom } from './margin';
import { PATH_STAGES, PRIORITIES, SALES_CHANNELS, biggestLoss, salesPath, stageNumbers, type PathData } from './path';
import { measurementPrompt } from './path-prompt';
import { AD_NETWORKS, type AdBrief } from './types';

const brief: AdBrief = { objetivo: 'Vender certificado digital', detalhes: [['Link', 'https://exemplo.test/comprar']], resumo: '' };

const row = (over: Partial<ResultRow>): ResultRow => ({
  chave: 'link:1',
  titulo: 'x',
  origem: 'anuncio',
  date: null,
  slot: null,
  cliques: 0,
  contatos: null,
  vendas: null,
  valorCentavos: null,
  mediaRowIds: [],
  ...over
});

const none: PathData = { links: null, leads: null, meta: null };

describe('salesPath', () => {
  it('tem as cinco etapas, na ordem, com uma ação e o porquê para todo canal', () => {
    for (const canal of SALES_CHANNELS) {
      for (const rede of AD_NETWORKS) {
        const path = salesPath(canal, rede);
        expect(path.map((s) => s.id)).toEqual([...PATH_STAGES]);
        for (const s of path) {
          expect(s.acao).toBeTruthy();
          expect(s.porque).toBeTruthy();
          expect(s.comoMedir.length).toBeGreaterThan(0);
        }
        expect(JSON.stringify(path)).toMatch(/site/i);
      }
    }
  });

  it('Pixel, link e código não são etapas e o contador não recebe anúncio', () => {
    for (const s of salesPath('site', 'meta')) expect(s.titulo).not.toMatch(/pixel|link|código/i);
    expect(JSON.stringify(salesPath('contador', 'meta'))).not.toMatch(/anunci|Pixel/i);
  });

  it('não traz preço nem percentual', () => {
    const all = JSON.stringify([PRIORITIES, SALES_CHANNELS.flatMap((c) => AD_NETWORKS.map((r) => salesPath(c, r)))]);
    expect(all).not.toMatch(/R\$|\d\s*%/);
  });

  it('a renovação pelo site vem primeiro', () => {
    expect(PRIORITIES[0]!.titulo).toBe('Renovação pelo site');
    for (const p of PRIORITIES) expect(`${p.titulo} ${p.motivo}`).toMatch(/site|compra/i);
  });
});

describe('stageNumbers', () => {
  it('sem dado não vira zero', () => {
    for (const canal of SALES_CHANNELS) expect(Object.values(stageNumbers(canal, 'meta', none)).flat()).toEqual([]);
    expect(Object.values(stageNumbers('site', 'meta', { links: [row({ origem: 'post', cliques: 4 })], leads: [], meta: null })).flat()).toEqual([]);
  });

  it('não mistura canais nem redes', () => {
    const data: PathData = { links: [row({ cliques: 10, contatos: 2 })], leads: [{ origem: 'indicacao', estagio: 'ganho' }], meta: { impressoes: 100, cliquesNoLink: 8, compras: null } };
    expect(stageNumbers('site', 'google', data).ver).toEqual([]);
    expect(stageNumbers('contador', 'meta', data).chama).toHaveLength(1);
    expect(Object.values(stageNumbers('afiliado', 'meta', data)).flat()).toEqual([]);
  });
});

describe('biggestLoss', () => {
  it('aponta a pior passagem entre números da mesma fonte', () => {
    const data: PathData = { links: [row({ cliques: 50, contatos: 20, vendas: 1 })], leads: null, meta: { impressoes: 1000, cliquesNoLink: 900, compras: null } };
    expect(biggestLoss(stageNumbers('site', 'meta', data))).toEqual({ etapa: 'compra', texto: 'De 20 em "Quem chama", 1 chegaram em "Quem compra".' });
  });

  it('sem números comparáveis, é nulo', () => {
    expect(biggestLoss(stageNumbers('site', 'meta', none))).toBeNull();
  });
});

describe('saleRoom', () => {
  it('lê os formatos comuns', () => {
    expect(parseReais('R$ 1.234,50')).toBe(1234.5);
    expect(parseReais('1.200')).toBe(1200);
    expect(parseReais('99.9')).toBe(99.9);
    expect(parseReais('dez')).toBeNull();
  });

  it('desconta custo e comissão, sem inventar o que falta', () => {
    expect(saleRoom('100', '10', '')).toBe(90);
    expect(saleRoom('100', '10', '25,50')).toBe(64.5);
    expect(saleRoom('10', '30', '')).toBe(-20);
    expect(saleRoom('', '10', '')).toBeNull();
    expect(saleRoom('100', '', '')).toBeNull();
    expect(saleRoom('100', '10', 'abc')).toBeNull();
  });
});

describe('measurementPrompt', () => {
  it('usa o link informado e os eventos das redes escolhidas', () => {
    const text = measurementPrompt({ canal: 'site', redes: ['meta'], empresa: 'Empresa', brief });
    expect(text).toContain('https://exemplo.test/comprar');
    expect(text).toContain('Purchase');
    expect(text).not.toContain('TAG DO GOOGLE');
  });

  it('sem link, manda perguntar', () => {
    const text = measurementPrompt({ canal: 'loja', redes: ['meta', 'google'], empresa: 'Empresa', brief: { ...brief, detalhes: [] } });
    expect(text).toContain('SITE: pergunte ao dono o endereço');
    expect(text).toContain('como conheceu');
    expect(text).toContain('TAG DO GOOGLE');
  });
});
