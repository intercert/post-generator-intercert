export interface HeatmapProps {
  rows: readonly string[];
  columns: readonly string[];
  values: readonly (readonly number[])[];
  highlightRow?: string;
  highlightColumns?: readonly string[];
  ariaLabel?: string;
}
