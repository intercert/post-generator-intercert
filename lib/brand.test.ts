import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BRAND,
  MAX_LOGO_CHARS,
  TEXT_LIMITS,
  contrastRatio,
  formatKindOfSize,
  hexToRgba,
  inkOn,
  isLightColor,
  layoutsFor,
  logoPositionFor,
  normalizeBrand,
  parseHex,
  withoutLogos
} from '@/lib/brand';

const LOGO_VALIDA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg';

describe('T-06 marca normalizada', () => {
  it('sem dados úteis, devolve o padrão completo e nunca lança erro', () => {
    for (const entrada of [null, undefined, {}, [], 42, 'texto']) {
      expect(normalizeBrand(entrada)).toEqual(DEFAULT_BRAND);
    }
  });

  it('devolve cópias dos layouts padrão, sem compartilhar a lista com DEFAULT_BRAND', () => {
    const marca = normalizeBrand({});
    expect(marca.layouts).not.toBe(DEFAULT_BRAND.layouts);
    expect(marca.layouts[0]).not.toBe(DEFAULT_BRAND.layouts[0]);
  });

  it('normaliza cores e troca as inválidas pelo padrão', () => {
    const marca = normalizeBrand({ corPrimaria: '#abc', corDestaque: 'azul', corFundo: ' #00ff00 ' });
    expect(marca.corPrimaria).toBe('#AABBCC');
    expect(marca.corDestaque).toBe(DEFAULT_BRAND.corDestaque);
    expect(marca.corFundo).toBe('#00FF00');
    expect(marca.corTexto).toBe(DEFAULT_BRAND.corTexto);
  });

  it('limpa textos curtos, respeita o limite e volta ao padrão quando vem vazio ou fora do tipo', () => {
    expect(normalizeBrand({ nome: '  Acme   Corp ' }).nome).toBe('Acme Corp');
    expect(normalizeBrand({ nome: 'a'.repeat(100) }).nome).toHaveLength(TEXT_LIMITS.nome);
    expect(normalizeBrand({ nome: '   ' }).nome).toBe(DEFAULT_BRAND.nome);
    expect(normalizeBrand({ nome: 5 }).nome).toBe(DEFAULT_BRAND.nome);
  });

  it('textos longos preservam quebras de linha, mas colapsam espaços e linhas em branco demais', () => {
    const marca = normalizeBrand({ conhecimento: 'linha1\n\n\n\nlinha2   x' });
    expect(marca.conhecimento).toBe('linha1\n\nlinha2 x');
  });

  it('só aceita como logo um PNG em data URL, dentro do tamanho máximo', () => {
    expect(normalizeBrand({ logo: LOGO_VALIDA }).logo).toBe(LOGO_VALIDA);
    expect(normalizeBrand({ logo: 'data:image/png;base64,AAAA' }).logo).toBe('');
    expect(normalizeBrand({ logo: 'data:image/jpeg;base64,/9j/4AAQ' }).logo).toBe('');
    expect(normalizeBrand({ logo: LOGO_VALIDA + 'A'.repeat(MAX_LOGO_CHARS) }).logo).toBe('');
    expect(normalizeBrand({ logoClara: LOGO_VALIDA }).logoClara).toBe(LOGO_VALIDA);
  });

  it('mantém um layout por tipo, descarta tipos inválidos e limpa os textos', () => {
    const marca = normalizeBrand({
      layouts: [
        { tipo: 'cartao', quando: 'A' },
        { tipo: 'cartao', quando: 'B' },
        { tipo: 'invalido' },
        'lixo',
        { tipo: 'produto', descricao: '  d  ' }
      ]
    });
    expect(marca.layouts).toEqual([
      { tipo: 'cartao', quando: 'A', descricao: '' },
      { tipo: 'produto', quando: '', descricao: 'd' }
    ]);
  });

  it('layouts vazios ou inválidos voltam aos dois layouts padrão; os de story ficam vazios', () => {
    expect(normalizeBrand({ layouts: [] }).layouts).toEqual(DEFAULT_BRAND.layouts);
    expect(normalizeBrand({ layouts: [{ tipo: 'xx' }] }).layouts).toEqual(DEFAULT_BRAND.layouts);
    expect(normalizeBrand({ layoutsStory: [] }).layoutsStory).toEqual([]);
    expect(normalizeBrand({ layoutsStory: [{ tipo: 'xx' }] }).layoutsStory).toEqual([]);
  });

  it('opções com lista fechada voltam ao padrão quando o valor não existe', () => {
    const marca = normalizeBrand({ logoPosicao: 'topo-centro', motivo: 'xx', raio: 'grande' });
    expect(marca.logoPosicao).toBe('topo-centro');
    expect(marca.motivo).toBe(DEFAULT_BRAND.motivo);
    expect(marca.raio).toBe('grande');
  });
});

describe('T-07 cores e formato', () => {
  it('parseHex aceita #RGB e #RRGGBB e devolve #RRGGBB em maiúsculas', () => {
    expect(parseHex('#abc')).toBe('#AABBCC');
    expect(parseHex('#a1b2c3')).toBe('#A1B2C3');
    expect(parseHex(' #fff ')).toBe('#FFFFFF');
  });

  it('parseHex devolve null para o que não é cor', () => {
    expect(parseHex('abc')).toBeNull();
    expect(parseHex('#abcd')).toBeNull();
    expect(parseHex(12)).toBeNull();
    expect(parseHex(null)).toBeNull();
  });

  it('hexToRgba converte a cor e usa preto quando ela é inválida', () => {
    expect(hexToRgba('#0052FF', 0.5)).toBe('rgba(0, 82, 255, 0.5)');
    expect(hexToRgba('azul', 1)).toBe('rgba(0, 0, 0, 1)');
  });

  it('contraste, luminosidade e cor do texto seguem o padrão WCAG', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
    expect(isLightColor('#FFFFFF')).toBe(true);
    expect(isLightColor('#000000')).toBe(false);
    expect(inkOn('#FFFFFF')).toBe('#0F172A');
    expect(inkOn('#0B132B')).toBe('#FFFFFF');
    expect(inkOn('#FFFFFF', '#111111')).toBe('#111111');
  });

  it('formatKindOfSize chama de story o que tem altura de pelo menos 1,6 vez a largura', () => {
    expect(formatKindOfSize(1080, 1920)).toBe('story');
    expect(formatKindOfSize(1080, 1728)).toBe('story');
    expect(formatKindOfSize(1080, 1727)).toBe('feed');
    expect(formatKindOfSize(1080, 1350)).toBe('feed');
    expect(formatKindOfSize(1080, 1080)).toBe('feed');
    expect(formatKindOfSize(0, 100)).toBe('feed');
  });

  it('layoutsFor e logoPositionFor usam os de story só quando a marca tem layouts de story', () => {
    const comStory = normalizeBrand({
      layouts: [{ tipo: 'cartao' }],
      layoutsStory: [{ tipo: 'tela-cheia' }],
      logoPosicao: 'rodape-direita',
      logoPosicaoStory: 'topo-esquerda'
    });
    expect(layoutsFor(comStory, 'story').map((l) => l.tipo)).toEqual(['tela-cheia']);
    expect(layoutsFor(comStory, 'feed').map((l) => l.tipo)).toEqual(['cartao']);
    expect(logoPositionFor(comStory, 'story')).toBe('topo-esquerda');
    expect(logoPositionFor(comStory, 'feed')).toBe('rodape-direita');

    const semStory = normalizeBrand({ logoPosicao: 'rodape-direita', logoPosicaoStory: 'topo-esquerda' });
    expect(layoutsFor(semStory, 'story')).toBe(semStory.layouts);
    expect(logoPositionFor(semStory, 'story')).toBe('rodape-direita');
  });

  it('withoutLogos tira as duas logos sem alterar a marca original', () => {
    const marca = normalizeBrand({ logo: LOGO_VALIDA, logoClara: LOGO_VALIDA });
    const limpa = withoutLogos(marca);
    expect(limpa.logo).toBe('');
    expect(limpa.logoClara).toBe('');
    expect(marca.logo).toBe(LOGO_VALIDA);
  });
});
