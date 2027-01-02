import { describe, expect, it } from 'vitest';
import { campaignHref, focusedStrategy, legacyHref, LEGACY_ROUTES, openItemHref, readLocation, type LegacyRoute } from './steps';

const params = (href: string) => new URL(href, 'http://x').searchParams;

describe('campaignHref', () => {
  it('o começo do caminho não leva parâmetro', () => {
    expect(campaignHref({ passo: 'pedir' })).toBe('/campanha');
  });

  it('o Plano sem parte abre a estratégia; campo vazio não entra', () => {
    expect(campaignHref({ passo: 'plano', id: '', estrategia: '' })).toBe('/campanha?passo=plano&parte=estrategia');
    expect(campaignHref({ passo: 'criar', estrategia: 'e 1' })).toBe('/campanha?passo=criar&estrategia=e+1');
  });
});

describe('readLocation', () => {
  it('cai no começo quando o valor é desconhecido', () => {
    expect(readLocation(params('/campanha?passo=nada&parte=nada'))).toEqual({ passo: 'pedir', parte: 'estrategia' });
    expect(readLocation(params('/campanha?passo=plano&parte=funil'))).toEqual({ passo: 'criar', parte: 'funil' });
    expect(readLocation(params('/campanha?passo=plano&parte=anuncio')).passo).toBe('anuncios');
  });
});

describe('legacyHref', () => {
  it('cada endereço antigo leva ao seu lugar no caminho', () => {
    for (const route of Object.keys(LEGACY_ROUTES) as LegacyRoute[]) {
      const target = readLocation(params(legacyHref(route, {})));
      expect(target.passo).toBe(readLocation(params(campaignHref(LEGACY_ROUTES[route]))).passo);
    }
    expect(legacyHref('/estrategia', {})).toBe('/campanha?passo=plano&parte=estrategia');
    expect(legacyHref('/trafego', {})).toBe('/campanha?passo=plano&parte=anuncio');
    expect(legacyHref('/pipelines', {})).toBe('/campanha?passo=acompanhar');
  });

  it('preserva os parâmetros, com acento e repetidos', () => {
    const href = legacyHref('/funil', { id: 'f1', objetivo: 'Vender renovação', publico: ['a', 'b'], vazio: undefined });
    const query = params(href);
    expect(query.get('id')).toBe('f1');
    expect(query.get('objetivo')).toBe('Vender renovação');
    expect(query.getAll('publico')).toEqual(['a', 'b']);
    expect(query.has('vazio')).toBe(false);
  });

  it('o endereço antigo não troca o destino', () => {
    expect(legacyHref('/pipelines', { passo: 'pedir', parte: 'funil', id: 'p1' })).toBe('/campanha?passo=acompanhar&id=p1');
  });
});

describe('focusedStrategy', () => {
  it('segue a ordem: endereço, campanha aberta, o que o painel mostrou', () => {
    expect(focusedStrategy(params('/campanha?passo=criar&estrategia=a'), 'b', 'c')).toBe('a');
    expect(focusedStrategy(params('/campanha?passo=plano&parte=estrategia&id=a'), 'b', 'c')).toBe('a');
    expect(focusedStrategy(params('/campanha?passo=plano&parte=funil'), 'b', 'c')).toBe('b');
    expect(focusedStrategy(params('/campanha'), '', 'c')).toBe('c');
    expect(focusedStrategy(params('/campanha'), '', '')).toBe('');
  });

  it('o id de outra coisa não vira estratégia', () => {
    expect(focusedStrategy(params('/campanha?passo=plano&parte=funil&id=f1'), '', '')).toBe('');
    expect(focusedStrategy(params('/campanha?passo=acompanhar&id=p1'), '', '')).toBe('');
  });
});

describe('openItemHref', () => {
  it('mantém a estratégia em foco fora da parte dela', () => {
    expect(openItemHref({ passo: 'plano', parte: 'funil' }, 'f1', '?passo=plano&parte=funil&estrategia=e1')).toBe(
      '/campanha?passo=plano&parte=funil&id=f1&estrategia=e1'
    );
    expect(openItemHref({ passo: 'plano', parte: 'estrategia' }, 'e2', '?estrategia=e1')).toBe('/campanha?passo=plano&parte=estrategia&id=e2');
    expect(openItemHref({ passo: 'plano', parte: 'pesquisa' }, null, '')).toBe('/campanha?passo=plano&parte=pesquisa');
  });
});
