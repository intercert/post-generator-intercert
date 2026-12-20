export interface LineChartProps {
  series: readonly number[];
  previous?: readonly number[];
  labels: readonly string[];
  ariaLabel: string;
  id: string;
  /** Versão baixa, sem datas embaixo, para dentro de um cartão pequeno. */
  compact?: boolean;
}
