export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Texto miúdo depois do rótulo, como "sem chave". */
  note?: string;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  tone?: 'primary' | 'quiet';
  /** Para muitas opções: quebra em linhas de pílulas em vez de dividir a largura em partes iguais. */
  wrap?: boolean;
  hint?: string;
}
