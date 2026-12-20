import type { Brand, TEXT_LIMITS } from '@/lib/brand';

export type TextKey = Exclude<keyof typeof TEXT_LIMITS, 'quando' | 'descricao'>;

export type LayoutField = 'layouts' | 'layoutsStory';

export interface BrandModalProps {
  initial: Brand;
  /** Pontos que a análise pediu para a pessoa conferir. */
  notes?: string[];
  /** Frase sobre a origem dos dados (ex.: "Analisado por Claude"). */
  source?: string;
  onSave: (brand: Brand) => void;
  onCancel: () => void;
}

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  max: number;
  multiline?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}

export interface SelectProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}

export interface LogoPickerProps {
  title: string;
  hint: string;
  value: string;
  dark?: boolean;
  onChange: (png: string) => void;
}
