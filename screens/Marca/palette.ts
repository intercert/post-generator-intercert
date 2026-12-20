import { type Brand, type ColorKey } from '@/lib/brand';
import type { PaletteColor } from './types';

const SWATCHES: { key: ColorKey; label: string }[] = [
  { key: 'corPrimaria', label: 'Principal' },
  { key: 'corDestaque', label: 'Destaque' },
  { key: 'corFundo', label: 'Fundo' },
  { key: 'corTexto', label: 'Texto' }
];

/** Lê a paleta oficial ("Nome #RRGGBB (uso)", uma por linha); sem ela, mostra as quatro cores da arte. */
export function parsePalette(brand: Brand): PaletteColor[] {
  const parsed: PaletteColor[] = [];
  for (const line of brand.paleta.split('\n')) {
    const m = /^(.*?)\s*(#[0-9a-fA-F]{6})\s*(?:\((.*)\))?\s*$/.exec(line.trim());
    if (m) parsed.push({ name: m[1].trim() || 'Cor', hex: m[2].toUpperCase(), use: (m[3] ?? '').trim() });
  }
  if (parsed.length) return parsed;
  return SWATCHES.map((sw) => ({ name: sw.label, hex: brand[sw.key].toUpperCase(), use: '' }));
}
