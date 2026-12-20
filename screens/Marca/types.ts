import type { Brand, FormatKind } from '@/lib/brand';
import type { SampleInput } from '@/lib/samples';

export type Provider = 'claude' | 'openai' | 'gemini';

export interface Upload {
  id: string;
  /** Nome do arquivo de origem. */
  name: string;
  /** Texto curto para a miniatura (ex.: "pág. 3"). */
  caption: string;
  /** Post publicado ou página de um manual de identidade visual. */
  origem: 'post' | 'manual';
  /** Feed ou story (só vale para posts). Detectado pela proporção; a pessoa pode trocar. */
  formato: FormatKind;
  dataUrl: string;
}

export interface Draft {
  brand: Brand;
  notes: string[];
  source: string;
  /** Referências (miniaturas) dos arquivos analisados; só vão para o banco quando a pessoa salva. */
  samples: SampleInput[];
}

export interface PaletteColor {
  name: string;
  hex: string;
  use: string;
}
