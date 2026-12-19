import { describe, expect, it } from 'vitest';
import { textWidth } from '../agents/funnel-graphic';
import {
  LAYER_ICONS,
  STRATEGY_GRAPHIC_COLORS,
  STRATEGY_GRAPHIC_COLORS_LIGHT,
  strategyFileName,
  strategyGraphicGeometry,
  strategySvg,
  type GraphicBox
} from './graphic';
import { LAYER_KINDS, type StrategyLayer, type StrategyView } from './types';

const layer = (i: number, extra: Partial<StrategyLayer> = {}): StrategyLayer => ({
  tipo: LAYER_KINDS[i % LAYER_KINDS.length],
  nome: `Camada ${i + 1}`,
  publico: 'Clientes',
  canal: 'WhatsApp',
  acao: 'Enviar o lembrete.',
  entregas: [],
  avanca: 'Respondeu.',
  metrica: 'Respostas',
  mensagens: [],
  objecoes: [],
  formulario: [],
  ...extra
});

const view = (count: number, extra: Partial<StrategyLayer> = {}): StrategyView => ({
  id: '1',
  titulo: 'Renovação do certificado',
  resumo: 'Resumo',
  prioridade: 'Base',
  metricaChave: 'Renovações',
  camadas: Array.from({ length: count }, (_, i) => layer(i, extra)),
  avisos: [],
  briefing: { intencao: 'Renovar' },
  origem: 'ia',
  createdAt: '2026-12-19T00:00:00Z'
});

const overlaps = (a: GraphicBox, b: GraphicBox) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('strategyGraphicGeometry', () => {
  it.each([3, 4, 5, 6, 7])('com %i camadas, os cartões não se cruzam nem cobrem anéis e tudo cabe no desenho', (count) => {
    for (const layout of ['largo', 'estreito'] as const) {
      const { width, height, layers } = strategyGraphicGeometry(count, layout);
      expect(layers).toHaveLength(count);
      layers.forEach(({ card, ring }, i) => {
        for (const box of [card, ring]) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          expect(box.y + box.height).toBeLessThanOrEqual(height);
        }
        layers.forEach((other, j) => {
          expect(overlaps(card, other.ring)).toBe(false);
          if (i !== j) expect(overlaps(card, other.card)).toBe(false);
        });
      });
    }
  });

  it('não passa de sete camadas', () => {
    expect(strategyGraphicGeometry(12).layers).toHaveLength(7);
    expect(strategySvg(view(9)).match(/data-camada=/g)).toHaveLength(7);
  });
});

describe('strategySvg', () => {
  it('desenha número, nome, ícone, cartão e métrica chave de cada camada', () => {
    const svg = strategySvg(view(6));
    expect(svg.match(/data-camada=/g)).toHaveLength(6);
    expect(svg.match(/data-cartao=/g)).toHaveLength(6);
    for (const tipo of LAYER_KINDS.slice(0, 6)) expect(svg).toContain(`data-icone="${tipo}"`);
    expect(svg).toContain('MÉTRICA CHAVE');
    expect(svg).toContain('>Renovações</text>');
    expect(svg).toContain('>1 · WhatsApp</text>');
  });

  it('tem um ícone para cada tipo', () => {
    expect(Object.keys(LAYER_ICONS).sort()).toEqual([...LAYER_KINDS].sort());
  });

  it('é escuro por padrão e claro quando pedido', () => {
    expect(strategySvg(view(3))).toContain(`fill="${STRATEGY_GRAPHIC_COLORS.fundo}"`);
    expect(strategySvg(view(3), STRATEGY_GRAPHIC_COLORS_LIGHT)).toContain('fill="#ffffff"');
  });

  it('escapa o XML', () => {
    const svg = strategySvg({ ...view(3, { nome: '<b>&"' }), titulo: '</svg><script>' });
    expect(svg).not.toContain('<script>');
    expect(svg).not.toContain('<b>');
    expect(svg).toContain('&lt;b&gt;&amp;&quot;');
  });

  it.each(['largo', 'estreito'] as const)('corta texto enorme sem vazar (%s)', (layout) => {
    const huge = `${'palavra '.repeat(200)}${'X'.repeat(500)}`;
    const data = { ...view(7, { nome: huge, canal: huge, acao: huge, metrica: huge }), titulo: huge, resumo: huge, metricaChave: huge };
    const svg = strategySvg(data, STRATEGY_GRAPHIC_COLORS, layout);
    const { width } = strategyGraphicGeometry(7, layout);
    const texts = [...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-size="([\d.]+)" fill="[^"]*"( font-weight="700")?( text-anchor="middle")?>([^<]*)<\/text>/g)];
    expect(texts.length).toBe(svg.match(/<text /g)?.length);
    for (const [, x, size, bold, middle, content] of texts) {
      const w = textWidth(content, Number(size), Boolean(bold));
      expect(Number(x) - (middle ? w / 2 : 0)).toBeGreaterThanOrEqual(0);
      expect(Number(x) + (middle ? w / 2 : w)).toBeLessThanOrEqual(width);
    }
    expect(svg).toContain('…');
  });
});

describe('strategyFileName', () => {
  it('tira acentos e símbolos', () => {
    expect(strategyFileName('Estratégia: Renovação!')).toBe('estrategia-renovacao.png');
    expect(strategyFileName('', true)).toBe('estrategia-claro.png');
  });
});
