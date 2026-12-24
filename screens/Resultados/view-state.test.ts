import { describe, expect, it } from 'vitest';
import { adsPeriod, effectivePeriod, legacyHref, overviewPeriod, parseResultsState, periodsFor, periodSuffix, resultsHref, withinPeriod } from './view-state';

const parse = (query: string) => parseResultsState(new URLSearchParams(query));

describe('parseResultsState', () => {
  it('sem parâmetros abre o Resumo dos últimos 30 dias', () => {
    expect(parse('')).toEqual({ view: 'resumo', kind: 'posts', period: '30d', exporting: false });
  });

  it('lê a visão, o tipo, o período e a exportação', () => {
    expect(parse('ver=publicacoes&tipo=stories&periodo=7d&exportar=1')).toEqual({ view: 'publicacoes', kind: 'stories', period: '7d', exporting: true });
  });

  it('valor desconhecido vira o padrão', () => {
    expect(parse('ver=nada&periodo=toString&exportar=sim')).toEqual({ view: 'resumo', kind: 'posts', period: '30d', exporting: false });
  });
});

describe('resultsHref', () => {
  it('não escreve o que é padrão', () => {
    expect(resultsHref({ view: 'resumo', kind: 'posts', period: '30d', exporting: false })).toBe('/visao-geral');
  });

  it('o tipo só vale em Publicações', () => {
    expect(resultsHref({ view: 'publico', kind: 'stories', period: '90d' })).toBe('/visao-geral?ver=publico&periodo=90d');
    expect(resultsHref({ view: 'publicacoes', kind: 'stories' })).toBe('/visao-geral?ver=publicacoes&tipo=stories');
  });

  it('volta ao mesmo estado', () => {
    const state = { view: 'anuncios', kind: 'posts', period: 'hoje', exporting: true } as const;
    expect(parse(resultsHref(state).split('?')[1]!)).toEqual(state);
  });
});

describe('períodos', () => {
  it('cada visão oferece só o que consegue mostrar', () => {
    expect(periodsFor('resumo', 'posts')).toEqual(['7d', '30d', '90d']);
    expect(periodsFor('publicacoes', 'posts')).toEqual(['7d', '30d', '90d', 'tudo']);
    expect(periodsFor('publicacoes', 'stories')).toEqual(['7d', '30d']);
    expect(periodsFor('publico', 'posts')).toEqual([]);
    expect(periodsFor('anuncios', 'posts')).toEqual(['hoje', '7d', '30d', '90d']);
  });

  it('usa o mais próximo quando a visão não tem o escolhido', () => {
    expect(effectivePeriod('hoje', 'resumo', 'posts')).toBe('7d');
    expect(effectivePeriod('tudo', 'resumo', 'posts')).toBe('90d');
    expect(effectivePeriod('90d', 'publicacoes', 'stories')).toBe('30d');
    expect(effectivePeriod('hoje', 'publico', 'posts')).toBe('hoje');
    expect(overviewPeriod('tudo')).toBe('90d');
    expect(adsPeriod('tudo')).toBe('90d');
    expect(adsPeriod('hoje')).toBe('hoje');
  });

  it('completa a frase, menos em "Tudo"', () => {
    expect(periodSuffix('7d')).toBe(' nos últimos 7 dias');
    expect(periodSuffix('tudo')).toBe('');
  });

  it('o recorte inclui hoje e o que está agendado', () => {
    const now = Date.UTC(2026, 11, 23);
    const day = 86_400_000;
    expect(withinPeriod(now - 6 * day, now, '7d')).toBe(true);
    expect(withinPeriod(now - 8 * day, now, '7d')).toBe(false);
    expect(withinPeriod(now + 3 * day, now, '7d')).toBe(true);
    expect(withinPeriod(0, now, 'tudo')).toBe(true);
  });
});

describe('legacyHref', () => {
  it('leva cada endereço antigo para a visão certa', () => {
    expect(legacyHref('posts', {})).toBe('/visao-geral?ver=publicacoes&periodo=tudo');
    expect(legacyHref('insights', {})).toBe('/visao-geral?ver=publicacoes&periodo=tudo');
    expect(legacyHref('stories', {})).toBe('/visao-geral?ver=publicacoes&tipo=stories');
    expect(legacyHref('publico', {})).toBe('/visao-geral?ver=publico');
    expect(legacyHref('anuncios', {})).toBe('/visao-geral?ver=anuncios');
    expect(legacyHref('relatorios', {})).toBe('/visao-geral?exportar=1');
  });

  it('mantém os parâmetros que vieram', () => {
    expect(legacyHref('anuncios', { periodo: '7d', utm: ['a', 'b'], vazio: undefined })).toBe('/visao-geral?periodo=7d&utm=a&utm=b&ver=anuncios');
    expect(legacyHref('posts', { periodo: '7d' })).toBe('/visao-geral?periodo=7d&ver=publicacoes');
  });
});
