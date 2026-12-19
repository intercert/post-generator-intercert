import { describe, expect, it } from 'vitest';
import { STRATEGY_LIMITS } from './types';
import { briefFromForm, EMPTY_FORM, EXAMPLES, formatDate, layerPostHref, listLine, selectedIndex } from './view';

describe('briefFromForm', () => {
  it('exige a intenção', () => {
    expect(briefFromForm({ ...EMPTY_FORM, intencao: '   ' }).ok).toBe(false);
  });

  it('apara os textos e omite o que ficou vazio', () => {
    expect(briefFromForm({ ...EMPTY_FORM, intencao: ' vender ', preco: ' R$ 10 ', prazo: ' ' })).toEqual({ ok: true, brief: { intencao: 'vender', preco: 'R$ 10' } });
  });

  it('respeita os limites', () => {
    expect(briefFromForm({ ...EMPTY_FORM, intencao: 'a'.repeat(STRATEGY_LIMITS.intencao + 1) }).ok).toBe(false);
    expect(briefFromForm({ ...EMPTY_FORM, intencao: 'a', link: 'a'.repeat(STRATEGY_LIMITS.campo + 1) }).ok).toBe(false);
  });

  it('aceita todos os exemplos', () => {
    for (const example of EXAMPLES) expect(briefFromForm({ ...EMPTY_FORM, intencao: example.texto }).ok).toBe(true);
  });
});

describe('selectedIndex', () => {
  it('começa na primeira e não passa das pontas', () => {
    expect(selectedIndex(null, 3)).toBe(0);
    expect(selectedIndex(9, 3)).toBe(2);
    expect(selectedIndex(-1, 3)).toBe(0);
    expect(selectedIndex(0, 0)).toBeNull();
  });
});

describe('layerPostHref', () => {
  const estrategia = { briefing: { intencao: 'vender mais' } };
  const read = (href: string) => new URLSearchParams(href.slice(2));

  it('usa o conteúdo do anúncio como tema', () => {
    const q = read(layerPostHref(estrategia, { nome: 'Topo', acao: 'chamar', anuncio: { conteudo: 'Renove já', legenda: '', publico: '', verba: '' } }));
    expect(q.get('tema')).toBe('Renove já');
    expect(q.get('objetivo')).toBe('vender mais');
  });

  it('sem anúncio, usa o nome e a ação', () => {
    expect(read(layerPostHref(estrategia, { nome: 'Base', acao: 'avisar quem vence' })).get('tema')).toBe('Base: avisar quem vence');
  });
});

describe('textos da lista', () => {
  it('conta as camadas e trata data inválida', () => {
    expect(listLine({ camadas: 1, createdAt: 'x' })).toBe('1 camada · data desconhecida');
    expect(formatDate('2026-12-19T12:00:00Z')).toBe('19/12/2026');
  });
});
