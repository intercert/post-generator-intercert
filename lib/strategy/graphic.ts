// O desenho do funil comercial (3 a 7 camadas) em SVG, em funções puras: sem IA, sem rede, sem React. Cada camada é um
// anel com volume; o cartão ligado a ela traz canal, ação e métrica. Dois desenhos: `largo` (funil no meio, cartões
// alternando entre esquerda e direita) e `estreito` (funil em cima e cartões empilhados, para o celular). As cores vêm
// por parâmetro, para o PNG sair igual fora do tema da página.
import { escapeXml, wrapText } from '../agents/funnel-graphic';
import { STRATEGY_LIMITS, type LayerKind, type StrategyLayer, type StrategyView } from './types';

export type StrategyGraphicLayout = 'largo' | 'estreito';

export interface StrategyGraphicColors {
  fundo: string;
  texto: string;
  textoSuave: string;
  cartao: string;
  linha: string;
  /** Opacidade da sombra no chão. */
  sombra: number;
  /** Quanto clarear (ou escurecer, se negativo) a cor da camada para escrever sobre o cartão. */
  realce: number;
}

/** Tema escuro (o padrão). */
export const STRATEGY_GRAPHIC_COLORS: StrategyGraphicColors = {
  fundo: '#111113',
  texto: '#f4f4f6',
  textoSuave: '#a1a1aa',
  cartao: '#19191d',
  linha: '#2c2c33',
  sombra: 0.7,
  realce: 0.45
};

export const STRATEGY_GRAPHIC_COLORS_LIGHT: StrategyGraphicColors = {
  fundo: '#ffffff',
  texto: '#15161c',
  textoSuave: '#565a6b',
  cartao: '#f5f6fa',
  linha: '#dfe2ec',
  sombra: 0.22,
  realce: -0.2
};

/** Uma cor por posição no funil, escura o bastante para o texto branco. */
export const LAYER_COLORS = ['#2f63ff', '#0c8ca6', '#14894f', '#b87503', '#d2521b', '#cc2f66', '#7c42d6'] as const;

/** Desenhos de 24x24, só de traço. */
export const LAYER_ICONS: Record<LayerKind, string> = {
  anuncio: 'M3 10v4h3l8 4V6l-8 4H3z M7 14l1.5 6h2.5l-1-5 M17 9a4 4 0 0 1 0 6',
  conteudo: 'M5 3h9l5 5v13H5z M14 3v5h5 M8 12h8 M8 16h6',
  captura: 'M5 3v9a7 7 0 0 0 14 0V3h-5v9a2 2 0 0 1-4 0V3z M5 7h5 M14 7h5',
  atendimento: 'M4 4h16v12H10l-6 5z M8 9h8 M8 12h5',
  objecoes: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9.6 9.4a2.4 2.4 0 1 1 3.6 2c-.8.5-1.2 1-1.2 2 M12 16.6v.2',
  fechamento: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 12.3l2.8 2.8L16.4 9.4',
  retorno: 'M20 11a8 8 0 0 0-14.3-4 M5 3v4.5h4.5 M4 13a8 8 0 0 0 14.3 4 M19 21v-4.5h-4.5',
  'pos-venda': 'M12 20s-8-4.8-8-10.8A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 8 2.6c0 6-8 10.8-8 10.8z',
  base: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6 M16 4.4a3.5 3.5 0 0 1 0 6.4 M17.5 14.4c2.2.8 3.5 2.8 3.5 5.6'
};

export interface GraphicBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayerGeometry {
  /** Área do anel (a tela põe o botão em cima). */
  ring: GraphicBox;
  card: GraphicBox;
  /** Larguras de cima e de baixo do anel. */
  top: number;
  bottom: number;
  side: 'esquerda' | 'direita' | 'abaixo';
}

export interface StrategyGeometry {
  width: number;
  height: number;
  layers: LayerGeometry[];
}

interface Frame {
  width: number;
  margin: number;
  topWidth: number;
  minWidth: number;
  /** Altura do corpo do anel e distância entre um anel e o próximo. */
  body: number;
  pitch: number;
  ringTop: number;
  cardWidth: number;
  cardHeight: number;
  name: number;
}

const FRAMES: Record<StrategyGraphicLayout, Frame> = {
  largo: { width: 1200, margin: 32, topWidth: 430, minWidth: 210, body: 96, pitch: 118, ringTop: 262, cardWidth: 336, cardHeight: 214, name: 18 },
  estreito: { width: 600, margin: 20, topWidth: 540, minWidth: 260, body: 112, pitch: 136, ringTop: 290, cardWidth: 560, cardHeight: 312, name: 23 }
};

const FOOTER = 138;

/** Raio vertical da elipse de um anel com esta largura. */
const depth = (width: number) => Math.round(width * 0.06);

const layersOf = (estrategia: Pick<StrategyView, 'camadas'>): StrategyLayer[] => (estrategia.camadas ?? []).slice(0, STRATEGY_LIMITS.camadasMax);

/** Tamanho do desenho e a área de cada camada, para uma quantidade de camadas. */
export function strategyGraphicGeometry(count: number, layout: StrategyGraphicLayout = 'largo'): StrategyGeometry {
  const f = FRAMES[layout];
  const n = Math.max(0, Math.min(Math.trunc(count), STRATEGY_LIMITS.camadasMax));
  const step = (f.topWidth - f.minWidth) / Math.max(n, 1);
  const center = f.width / 2;
  const ringsEnd = f.ringTop + Math.max(n - 1, 0) * f.pitch + f.body + depth(f.minWidth);
  const cardsStart = ringsEnd + 40;

  const layers = Array.from({ length: n }, (_, i): LayerGeometry => {
    const top = f.topWidth - i * step;
    const bottom = top - step;
    const y = f.ringTop + i * f.pitch;
    const ring = { x: center - top / 2, y: y - depth(top), width: top, height: depth(top) + f.body + depth(bottom) };
    if (layout === 'estreito') {
      const card = { x: f.margin, y: cardsStart + i * (f.cardHeight + 16), width: f.cardWidth, height: f.cardHeight };
      return { ring, card, top, bottom, side: 'abaixo' };
    }
    const left = i % 2 === 0;
    const card = { x: left ? f.margin : f.width - f.margin - f.cardWidth, y: y + f.body / 2 - f.cardHeight / 2 + 8, width: f.cardWidth, height: f.cardHeight };
    return { ring, card, top, bottom, side: left ? 'esquerda' : 'direita' };
  });

  const end = Math.max(f.ringTop, ...layers.flatMap(({ ring, card }) => [ring.y + ring.height, card.y + card.height]));
  return { width: f.width, height: Math.ceil(end + 28 + FOOTER + f.margin), layers };
}

// ---------- texto ----------

interface TextStyle {
  size: number;
  color: string;
  width: number;
  lines?: number;
  bold?: boolean;
  center?: boolean;
}

const orPending = (value: string | null | undefined) => value?.trim() || 'A definir';

/** Um bloco de texto já quebrado e cortado. `y` é a linha de base da primeira linha. */
function block(text: string, x: number, y: number, style: TextStyle): { svg: string; lines: number } {
  const { size, color, width, lines = 1, bold = false, center = false } = style;
  const wrapped = wrapText(text, width, size, lines, bold);
  const attrs = `font-size="${size}" fill="${escapeXml(color)}"${bold ? ' font-weight="700"' : ''}${center ? ' text-anchor="middle"' : ''}`;
  const svg = wrapped.map((l, i) => `<text x="${x}" y="${y + i * Math.round(size * 1.3)}" ${attrs}>${escapeXml(l)}</text>`).join('');
  return { svg, lines: wrapped.length };
}

/** Mistura a cor com branco (amount > 0) ou preto (amount < 0). */
function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(value + (target - value) * Math.abs(amount))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

// ---------- desenho ----------

function icon(tipo: LayerKind, x: number, y: number, size: number, color: string): string {
  const path = LAYER_ICONS[tipo] ?? LAYER_ICONS.base;
  return `<path data-icone="${escapeXml(String(tipo))}" transform="translate(${x} ${y}) scale(${size / 24})" d="${path}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function gradients(prefix: string, count: number): string {
  return LAYER_COLORS.slice(0, count)
    .map((color, i) => {
      const stops: [number, string][] = [
        [0, shade(color, -0.42)],
        [0.28, shade(color, 0.14)],
        [0.55, color],
        [1, shade(color, -0.5)]
      ];
      const face = stops.map(([offset, c]) => `<stop offset="${offset}" stop-color="${c}"/>`).join('');
      return (
        `<linearGradient id="${prefix}-anel-${i}" x1="0" y1="0" x2="1" y2="0">${face}</linearGradient>` +
        `<linearGradient id="${prefix}-boca-${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(color, -0.68)}"/><stop offset="1" stop-color="${shade(color, -0.22)}"/></linearGradient>`
      );
    })
    .join('');
}

function ringSvg(layer: StrategyLayer, i: number, g: LayerGeometry, f: Frame, prefix: string): string {
  const center = f.width / 2;
  const y = f.ringTop + i * f.pitch;
  const bottomY = y + f.body;
  const rt = g.top / 2;
  const rb = g.bottom / 2;
  const dt = depth(g.top);
  const db = depth(g.bottom);
  const color = LAYER_COLORS[i];
  const body = `M ${center - rt} ${y} L ${center - rb} ${bottomY} A ${rb} ${db} 0 0 0 ${center + rb} ${bottomY} L ${center + rt} ${y} A ${rt} ${dt} 0 0 1 ${center - rt} ${y} Z`;

  // Selo com o número e o ícone, e o nome logo abaixo, centralizados na face da frente
  const size = f.name;
  const badge = Math.round(size * 1.6);
  const lineHeight = Math.round(size * 1.3);
  const width = g.bottom - 24;
  const name = orPending(layer.nome);
  const count = wrapText(name, width, size, 2, true).length;
  const total = badge + 4 + count * lineHeight;
  const startY = Math.round(y + dt + (f.body + db - dt - total) / 2);
  return [
    `<path d="${body}" fill="url(#${prefix}-anel-${i})"/>`,
    `<ellipse cx="${center}" cy="${y}" rx="${rt}" ry="${dt}" fill="url(#${prefix}-boca-${i})" stroke="${shade(color, 0.38)}" stroke-width="2"/>`,
    `<circle cx="${center - badge / 2 - 5}" cy="${startY + badge / 2}" r="${badge / 2}" fill="#ffffff"/>`,
    block(String(i + 1), center - badge / 2 - 5, Math.round(startY + badge / 2 + size * 0.36), { size, color: shade(color, -0.25), width: badge, bold: true, center: true }).svg,
    icon(layer.tipo, center + 5, startY, badge, '#ffffff'),
    block(name, center, startY + badge + 4 + size, { size, color: '#ffffff', width, lines: 2, bold: true, center: true }).svg
  ].join('');
}

function cardSvg(layer: StrategyLayer, i: number, g: LayerGeometry, layout: StrategyGraphicLayout, cores: StrategyGraphicColors): string {
  const { x, y, width, height } = g.card;
  const color = LAYER_COLORS[i];
  const big = layout === 'estreito';
  const size = big ? 26 : 16;
  const label = big ? 21 : 14;
  const line = Math.round(size * 1.3);
  const textX = x + 22;
  const max = width - 40;
  const style = { color: cores.texto, width: max, size };
  const eyebrow = { color: cores.textoSuave, width: max, size: label, bold: true };

  const headY = y + (big ? 42 : 30);
  const actionLabelY = headY + (big ? 40 : 28);
  const actionY = actionLabelY + line;
  const metricLabelY = actionY + 3 * line + (big ? 10 : 6);

  return [
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" fill="${cores.cartao}" stroke="${cores.linha}"/>`,
    `<rect x="${x}" y="${y + 16}" width="5" height="${height - 32}" rx="2.5" fill="${color}"/>`,
    block(`${i + 1} · ${orPending(layer.canal)}`, textX, headY, { ...style, color: shade(color, cores.realce), bold: true, size: size + 2 }).svg,
    block('O QUE FAZER', textX, actionLabelY, eyebrow).svg,
    block(orPending(layer.acao), textX, actionY, { ...style, lines: 3 }).svg,
    block('MÉTRICA', textX, metricLabelY, eyebrow).svg,
    block(orPending(layer.metrica), textX, metricLabelY + line, { ...style, lines: 2 }).svg
  ].join('');
}

function connector(i: number, g: LayerGeometry, f: Frame): string {
  const y = f.ringTop + i * f.pitch + f.body / 2 + 8;
  const half = (g.top + g.bottom) / 4;
  const left = g.side === 'esquerda';
  const from = f.width / 2 + (left ? -half : half);
  const to = left ? g.card.x + g.card.width : g.card.x;
  const color = LAYER_COLORS[i];
  return `<line x1="${from}" y1="${y}" x2="${to}" y2="${y}" stroke="${color}" stroke-width="2.5"/><circle cx="${to}" cy="${y}" r="5" fill="${color}"/>`;
}

/** O funil como um documento SVG completo, com largura e altura próprias (o navegador precisa delas para o PNG). */
export function strategySvg(estrategia: StrategyView, cores: StrategyGraphicColors = STRATEGY_GRAPHIC_COLORS, layout: StrategyGraphicLayout = 'largo'): string {
  const f = FRAMES[layout];
  const layers = layersOf(estrategia);
  const geometry = strategyGraphicGeometry(layers.length, layout);
  const { width, height } = geometry;
  const wide = layout === 'largo';
  const center = width / 2;
  const prefix = `ef-${layout}`;
  const title = orPending(estrategia.titulo);
  const full = width - f.margin * 2;

  const titleSize = wide ? 34 : 30;
  const eyebrow = block('FUNIL DE VENDAS', center, wide ? 48 : 40, { size: wide ? 15 : 18, color: cores.textoSuave, width: full, bold: true, center: true });
  const titleY = wide ? 92 : 80;
  const heading = block(title, center, titleY, { size: titleSize, color: cores.texto, width: full, lines: 2, bold: true, center: true });
  const summary = block(estrategia.resumo?.trim() ?? '', center, titleY + (heading.lines - 1) * Math.round(titleSize * 1.3) + 36, {
    size: wide ? 18 : 21,
    color: cores.textoSuave,
    width: wide ? 980 : full,
    lines: wide ? 2 : 3,
    center: true
  });

  // De baixo para cima, para o anel de cima cobrir a boca do de baixo
  const rings = layers.map((layer, i) => `<g data-camada="${i}">${ringSvg(layer, i, geometry.layers[i], f, prefix)}</g>`).reverse();
  const last = geometry.layers.at(-1);
  const floor = last
    ? `<ellipse cx="${center}" cy="${last.ring.y + last.ring.height + 8}" rx="${last.bottom / 2 + 16}" ry="11" fill="#000000" opacity="${cores.sombra}" filter="url(#${prefix}-borrao)"/>`
    : '';

  const footerY = height - f.margin - FOOTER;
  const keySize = wide ? 24 : 25;
  const key = orPending(estrategia.metricaChave);
  const keyY = footerY + (wrapText(key, full - 80, keySize, 2, true).length === 1 ? 90 : 76);
  const accent = `${prefix}-faixa`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" role="img" aria-label="${escapeXml(`Funil de vendas: ${title}`)}">`,
    '<defs>',
    gradients(prefix, layers.length),
    `<linearGradient id="${accent}" x1="0" y1="0" x2="1" y2="0">${LAYER_COLORS.map((c, i) => `<stop offset="${(i / (LAYER_COLORS.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`,
    `<filter id="${prefix}-borrao" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>`,
    '</defs>',
    `<rect width="${width}" height="${height}" fill="${cores.fundo}"/>`,
    eyebrow.svg,
    heading.svg,
    summary.svg,
    wide ? layers.map((_, i) => connector(i, geometry.layers[i], f)).join('') : '',
    floor,
    ...rings,
    ...layers.map((layer, i) => `<g data-cartao="${i}">${cardSvg(layer, i, geometry.layers[i], layout, cores)}</g>`),
    `<rect x="${f.margin}" y="${footerY}" width="${full}" height="${FOOTER}" rx="16" fill="${cores.cartao}" stroke="${cores.linha}"/>`,
    `<rect x="${center - 60}" y="${footerY}" width="120" height="5" rx="2.5" fill="url(#${accent})"/>`,
    block('MÉTRICA CHAVE', center, footerY + 40, { size: wide ? 14 : 18, color: cores.textoSuave, width: full - 80, bold: true, center: true }).svg,
    block(key, center, keyY, { size: keySize, color: cores.texto, width: full - 80, lines: 2, bold: true, center: true }).svg,
    '</svg>'
  ].join('');
}

/** O rótulo do botão de uma camada, para leitor de tela. */
export function layerLabel(layer: StrategyLayer, i: number): string {
  return `Camada ${i + 1}, ${orPending(layer.nome)}. Canal: ${orPending(layer.canal)}. O que fazer: ${orPending(layer.acao)}. Métrica: ${orPending(layer.metrica)}`;
}

/** "estrategia-renovar-certificado.png": o título sem acentos nem símbolos. */
export function strategyFileName(titulo: string | null | undefined, claro = false): string {
  const slug = (titulo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '')
    .replace(/^estrategia-?/, '');
  return `${['estrategia', slug, claro ? 'claro' : ''].filter(Boolean).join('-')}.png`;
}
