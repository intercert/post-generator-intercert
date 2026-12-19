// A imagem do funil de marketing em SVG (texto), em funções puras: sem IA, sem rede, sem React. As cores são fixas e vêm
// por parâmetro, para o PNG sair igual fora do tema da página. Dado ausente vira "Sem dado", como no resto da tela.
// Dois desenhos: `largo` (funil à esquerda, detalhes à direita) e `estreito` (tudo dentro do funil, para o celular).
import { FUNNEL_GOAL_LABEL, type FunnelStage, type FunnelView } from './funnel-types';
import { NO_DATA, groupByStage, plural, textOrNoData, type StageGroup } from './funnel-view';

export type FunnelGraphicLayout = 'largo' | 'estreito';

export interface FunnelGraphicColors {
  fundo: string;
  texto: string;
  textoSuave: string;
  cartao: string;
  linha: string;
  /** Texto sobre as faixas coloridas. */
  sobreEtapa: string;
  etapas: Record<FunnelStage, string>;
}

/** Tema escuro do painel (o padrão). */
export const FUNNEL_GRAPHIC_COLORS: FunnelGraphicColors = {
  fundo: '#111113',
  texto: '#f4f4f6',
  textoSuave: '#a1a1aa',
  cartao: '#17171a',
  linha: '#27272a',
  sobreEtapa: '#ffffff',
  etapas: { atracao: '#2f63ff', interesse: '#6d4ee6', decisao: '#a83aad', relacionamento: '#12806f' }
};

/** Tema claro do painel. */
export const FUNNEL_GRAPHIC_COLORS_LIGHT: FunnelGraphicColors = {
  fundo: '#ffffff',
  texto: '#15161c',
  textoSuave: '#565a6b',
  cartao: '#f5f6fa',
  linha: '#e0e3ec',
  sobreEtapa: '#ffffff',
  etapas: { atracao: '#2450d6', interesse: '#5b3fd1', decisao: '#9a2f9e', relacionamento: '#0f6e66' }
};

export interface StageBox {
  etapa: FunnelStage;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Geometry {
  width: number;
  height: number;
  /** A área de cada etapa no desenho (a tela põe os botões em cima). */
  stages: StageBox[];
}

const ETAPAS: FunnelStage[] = ['atracao', 'interesse', 'decisao', 'relacionamento'];

const WIDE = { width: 1100, top: 228, band: 196, gap: 10, center: 250, topWidth: 440, step: 55, cardX: 490, cardRight: 1060, footer: 40 };
const NARROW = { width: 600, top: 244, band: 314, gap: 8, topWidth: 576, step: 40, footer: 20 };

/** Tamanho do desenho e a área de cada etapa, na ordem da jornada. */
export function funnelGraphicGeometry(layout: FunnelGraphicLayout = 'largo'): Geometry {
  const g = layout === 'largo' ? WIDE : NARROW;
  const x = layout === 'largo' ? WIDE.center - WIDE.topWidth / 2 : (NARROW.width - NARROW.topWidth) / 2;
  const width = layout === 'largo' ? WIDE.cardRight - x : NARROW.topWidth;
  return {
    width: g.width,
    height: g.top + ETAPAS.length * g.band + (ETAPAS.length - 1) * g.gap + g.footer,
    stages: ETAPAS.map((etapa, i) => ({ etapa, x, y: g.top + i * (g.band + g.gap), width, height: g.band }))
  };
}

// ---------- texto ----------

/** Tira o que o XML não aceita (controles e metade solta de um emoji) e escapa os caracteres reservados. */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Largura aproximada de um caractere, em frações do tamanho da letra (folgada, porque não há como medir sem navegador). */
function charWidth(char: string): number {
  if (/[ .,:;!'|ijlIí()[\]]/.test(char)) return 0.32;
  if (/[mwMW@%—…]/.test(char)) return 0.95;
  if (/\p{Lu}/u.test(char)) return 0.73;
  if (/[ -ɏ]/.test(char)) return 0.57;
  return 1.1; // emoji e outros alfabetos
}

export function textWidth(text: string, size: number, bold = false): number {
  let total = 0;
  for (const char of text) total += charWidth(char);
  return total * size * (bold ? 1.08 : 1);
}

/** Quebra o texto em até `maxLines` linhas que cabem em `maxWidth`; palavra enorme é partida e o que sobrar vira "…". */
export function wrapText(text: string, maxWidth: number, size: number, maxLines: number, bold = false): string[] {
  const fits = (s: string) => textWidth(s, size, bold) <= maxWidth;
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (fits(joined)) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    while (!fits(word) && lines.length <= maxLines) {
      const chars = Array.from(word);
      let n = 1;
      while (n < chars.length && fits(chars.slice(0, n + 1).join(''))) n += 1;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    line = word;
    if (lines.length > maxLines) break;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = Array.from(kept[maxLines - 1]);
  while (last.length > 0 && !fits(`${last.join('').trimEnd()}…`)) last.pop();
  kept[maxLines - 1] = `${last.join('').replace(/[\s.,;:]+$/, '')}…`;
  return kept;
}

// ---------- desenho ----------

interface TextStyle {
  size: number;
  color: string;
  width: number;
  lines?: number;
  bold?: boolean;
  center?: boolean;
}

/** Um bloco de texto já quebrado. `y` é a linha de base da primeira linha. */
function block(text: string, x: number, y: number, style: TextStyle): { svg: string; lines: number } {
  const { size, color, width, lines = 1, bold = false, center = false } = style;
  const wrapped = wrapText(text, width, size, lines, bold);
  const attrs = `font-size="${size}" fill="${escapeXml(color)}"${bold ? ' font-weight="700"' : ''}${center ? ' text-anchor="middle"' : ''}`;
  const svg = wrapped.map((l, i) => `<text x="${x}" y="${y + i * Math.round(size * 1.3)}" ${attrs}>${escapeXml(l)}</text>`).join('');
  return { svg, lines: wrapped.length };
}

function trapezoid(center: number, y: number, top: number, bottom: number, height: number, color: string): string {
  return `<polygon points="${center - top / 2},${y} ${center + top / 2},${y} ${center + bottom / 2},${y + height} ${center - bottom / 2},${y + height}" fill="${escapeXml(color)}"/>`;
}

const piecesLabel = (group: StageGroup, hasPieces: boolean) =>
  !hasPieces ? NO_DATA : group.counts.total === 0 ? 'Nenhuma peça' : plural(group.counts.total, 'peça', 'peças');

function wideStage(group: StageGroup, i: number, box: StageBox, cores: FunnelGraphicColors, hasPieces: boolean): string {
  const { center, topWidth, step, cardX, cardRight } = WIDE;
  const top = topWidth - i * step;
  const bottom = top - step;
  const color = cores.etapas[group.etapa];
  const { y, height } = box;
  const middle = y + height / 2;
  const inside = { color: cores.sobreEtapa, width: bottom - 16, center: true };
  const textX = cardX + 24;
  const textWidthMax = cardRight - textX - 16;
  return [
    `<line x1="${center + bottom / 2}" y1="${middle}" x2="${cardX}" y2="${middle}" stroke="${escapeXml(color)}" stroke-width="2" stroke-dasharray="4 5"/>`,
    trapezoid(center, y, top, bottom, height, color),
    block(group.label, center, middle - 16, { ...inside, size: 23, bold: true }).svg,
    block(group.faixa, center, middle + 16, { ...inside, size: 18 }).svg,
    block(piecesLabel(group, hasPieces), center, middle + 44, { ...inside, size: 18 }).svg,
    `<rect x="${cardX}" y="${y}" width="${cardRight - cardX}" height="${height}" rx="14" fill="${escapeXml(cores.cartao)}" stroke="${escapeXml(cores.linha)}"/>`,
    `<rect x="${cardX}" y="${y + 16}" width="5" height="${height - 32}" rx="2.5" fill="${escapeXml(color)}"/>`,
    block('MENSAGEM', textX, y + 28, { size: 14, color: cores.textoSuave, width: textWidthMax, bold: true }).svg,
    block(group.mensagem, textX, y + 55, { size: 20, color: cores.texto, width: textWidthMax, lines: 3 }).svg,
    block('COMO MEDIR', textX, y + 134, { size: 14, color: cores.textoSuave, width: textWidthMax, bold: true }).svg,
    block(group.metrica, textX, y + 159, { size: 18, color: cores.texto, width: textWidthMax, lines: 2 }).svg
  ].join('');
}

function narrowStage(group: StageGroup, i: number, box: StageBox, cores: FunnelGraphicColors, hasPieces: boolean): string {
  const center = NARROW.width / 2;
  const top = NARROW.topWidth - i * NARROW.step;
  const bottom = top - NARROW.step;
  const { y, height } = box;
  const inside = { color: cores.sobreEtapa, width: bottom - 40, center: true };
  return [
    trapezoid(center, y, top, bottom, height, cores.etapas[group.etapa]),
    block(group.label, center, y + 44, { ...inside, size: 32, bold: true }).svg,
    block(`${group.faixa} · ${piecesLabel(group, hasPieces)}`, center, y + 76, { ...inside, size: 22 }).svg,
    block('MENSAGEM', center, y + 116, { ...inside, size: 17, bold: true }).svg,
    block(group.mensagem, center, y + 146, { ...inside, size: 23, lines: 3 }).svg,
    block('COMO MEDIR', center, y + 236, { ...inside, size: 17, bold: true }).svg,
    block(group.metrica, center, y + 266, { ...inside, size: 23, lines: 2 }).svg
  ].join('');
}

/** O funil como um documento SVG completo, com largura e altura próprias (o navegador precisa delas para o PNG). */
export function funnelSvg(funil: FunnelView, cores: FunnelGraphicColors = FUNNEL_GRAPHIC_COLORS, layout: FunnelGraphicLayout = 'largo'): string {
  const { width, height, stages } = funnelGraphicGeometry(layout);
  const wide = layout === 'largo';
  const groups = groupByStage(funil);
  const hasPieces = Array.isArray(funil.pecas);
  const title = textOrNoData(funil.titulo);
  const goal = (funil.briefing && FUNNEL_GOAL_LABEL[funil.briefing.tipo]) || NO_DATA;
  const margin = wide ? 40 : 20;
  const full = width - margin * 2;

  const eyebrow = block(`FUNIL DE MARKETING · ${goal.toUpperCase()}`, margin, wide ? 52 : 40, { size: wide ? 16 : 18, color: cores.textoSuave, width: full, bold: true });
  const titleSize = wide ? 34 : 32;
  const titleY = wide ? 96 : 82;
  const heading = block(title, margin, titleY, { size: titleSize, color: cores.texto, width: full, lines: 2, bold: true });
  const goalY = titleY + (heading.lines - 1) * Math.round(titleSize * 1.3) + 38;
  const objective = block(`Objetivo: ${textOrNoData(funil.briefing?.objetivo)}`, margin, goalY, {
    size: wide ? 20 : 22,
    color: cores.textoSuave,
    width: full,
    lines: wide ? 2 : 3
  });

  const draw = wide ? wideStage : narrowStage;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" role="img" aria-label="${escapeXml(`Funil de marketing: ${title}`)}">`,
    `<rect width="${width}" height="${height}" fill="${escapeXml(cores.fundo)}"/>`,
    eyebrow.svg,
    heading.svg,
    objective.svg,
    ...groups.map((group, i) => `<g data-etapa="${group.etapa}">${draw(group, i, stages[i], cores, hasPieces)}</g>`),
    '</svg>'
  ].join('');
}

/** "funil-contatos-certificado-digital.png": o título sem acentos nem símbolos. */
export function funnelFileName(titulo: string | null | undefined): string {
  const slug = (titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '')
    .replace(/^funil-?/, '');
  return slug ? `funil-${slug}.png` : 'funil.png';
}
