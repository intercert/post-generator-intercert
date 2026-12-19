import { describe, expect, it } from 'vitest';
import { FUNNEL_GRAPHIC_COLORS, escapeXml, funnelFileName, funnelGraphicGeometry, funnelSvg, textWidth, wrapText } from './funnel-graphic';
import { SAMPLE_FUNNEL } from './funnel-sample';
import type { FunnelView } from './funnel-types';

const LAYOUTS = ['largo', 'estreito'] as const;
const textsOf = (svg: string) => [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
const stageOf = (svg: string, etapa: string) => svg.split(`<g data-etapa="${etapa}">`)[1].split('</g>')[0];

describe('funnelSvg', () => {
  it.each(LAYOUTS)('desenha título, objetivo e as quatro etapas (%s)', (layout) => {
    const svg = funnelSvg(SAMPLE_FUNNEL, FUNNEL_GRAPHIC_COLORS, layout);
    const all = textsOf(svg).join(' ');
    for (const part of ['Funil de contatos', 'CAPTAR CONTATOS', 'Objetivo:', 'Atração', 'Interesse', 'Decisão', 'Relacionamento', 'Dias 1 a 10', '1 peça', 'Alcance e novos seguidores', 'MENSAGEM']) {
      expect(all).toContain(part);
    }
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).not.toMatch(/undefined|NaN|null|var\(--/);
  });

  it.each(LAYOUTS)('o funil afunila a cada etapa (%s)', (layout) => {
    const svg = funnelSvg(SAMPLE_FUNNEL, FUNNEL_GRAPHIC_COLORS, layout);
    const bands = [...svg.matchAll(/<polygon points="([^"]+)"/g)].map((m) => m[1].split(' ').map((p) => Number(p.split(',')[0])));
    expect(bands).toHaveLength(4);
    for (const [topLeft, topRight, bottomRight, bottomLeft] of bands) expect(bottomRight - bottomLeft).toBeLessThan(topRight - topLeft);
    for (let i = 1; i < 4; i += 1) expect(bands[i][1] - bands[i][0]).toBeLessThan(bands[i - 1][1] - bands[i - 1][0]);
  });

  it('usa as cores recebidas', () => {
    const cores = { ...FUNNEL_GRAPHIC_COLORS, fundo: '#010203', etapas: { ...FUNNEL_GRAPHIC_COLORS.etapas, decisao: '#a1b2c3' } };
    const svg = funnelSvg(SAMPLE_FUNNEL, cores);
    expect(svg).toContain('fill="#010203"');
    expect(svg).toContain('fill="#a1b2c3"');
  });

  it('escapa o que veio do dono', () => {
    const svg = funnelSvg({ ...SAMPLE_FUNNEL, titulo: '<script>a & "b"</script>' });
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;a &amp; &quot;b&quot;');
  });

  it('mostra "Sem dado" quando falta informação', () => {
    const vazio = { ...SAMPLE_FUNNEL, titulo: '', briefing: undefined, etapas: [], pecas: undefined } as unknown as FunnelView;
    const svg = funnelSvg(vazio);
    expect(textsOf(svg).join(' ')).toContain('Objetivo: Sem dado');
    // faixa de dias, peças, mensagem e métrica
    expect(textsOf(stageOf(svg, 'atracao')).filter((t) => t === 'Sem dado')).toHaveLength(4);
  });

  it('diz "Nenhuma peça" quando a lista veio vazia', () => {
    expect(funnelSvg({ ...SAMPLE_FUNNEL, pecas: [] })).toContain('>Nenhuma peça</text>');
  });

  it.each(LAYOUTS)('corta texto longo sem sair das etapas (%s)', (layout) => {
    const longo = 'palavra comprida demais '.repeat(60);
    const funil: FunnelView = {
      ...SAMPLE_FUNNEL,
      titulo: longo,
      briefing: { ...SAMPLE_FUNNEL.briefing, objetivo: 'x'.repeat(300) },
      etapas: SAMPLE_FUNNEL.etapas.map((e) => ({ ...e, mensagem: longo, metrica: 'W'.repeat(200) }))
    };
    const svg = funnelSvg(funil, FUNNEL_GRAPHIC_COLORS, layout);
    const { width, stages } = funnelGraphicGeometry(layout);
    for (const stage of stages) {
      const ys = [...stageOf(svg, stage.etapa).matchAll(/<text x="[^"]+" y="([^"]+)"/g)].map((m) => Number(m[1]));
      expect(Math.max(...ys)).toBeLessThan(stage.y + stage.height - 4);
    }
    for (const [, size, content] of svg.matchAll(/<text [^>]*font-size="(\d+)"[^>]*>([^<]*)<\/text>/g)) {
      expect(textWidth(content, Number(size))).toBeLessThanOrEqual(width - 40);
    }
    expect(svg).toContain('…');
    // O objetivo não invade a primeira etapa
    const header = svg.split('<g data-etapa=')[0];
    const headerYs = [...header.matchAll(/<text x="[^"]+" y="([^"]+)"/g)].map((m) => Number(m[1]));
    expect(Math.max(...headerYs)).toBeLessThan(stages[0].y - 8);
  });
});

describe('texto', () => {
  it('quebra por palavra, parte palavra enorme e põe reticências', () => {
    expect(wrapText('um dois', 500, 20, 2)).toEqual(['um dois']);
    const lines = wrapText('a'.repeat(100), 100, 20, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
    for (const line of lines) expect(textWidth(line, 20)).toBeLessThanOrEqual(100);
  });

  it('não parte um emoji ao meio e tira caracteres que o XML recusa', () => {
    for (const line of wrapText('🚀'.repeat(40), 100, 20, 2)) expect(escapeXml(line)).toBe(line);
    expect(escapeXml('a\u0000\u000bb\ud800c')).toBe('abc');
  });
});

describe('funnelFileName', () => {
  it('tira acentos e símbolos', () => {
    expect(funnelFileName('Funil de contatos: certificação!')).toBe('funil-de-contatos-certificacao.png');
    expect(funnelFileName('')).toBe('funil.png');
  });
});
