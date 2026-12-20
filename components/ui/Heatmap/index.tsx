import type { CSSProperties } from 'react';
import type { HeatmapProps } from './types';

/** Linha do mapa de calor: a coluna do dia e uma por faixa de horário (`--cols` vem do estilo do mapa). */
const HEAT_ROW = 'grid grid-cols-[40px_repeat(calc(var(--cols)_-_1),minmax(0,1fr))] items-center gap-2';

/** Célula do mapa de calor: do cinza (nível 0) ao destaque (nível 4). */
const HEAT_CELL =
  'block h-6 rounded-lg bg-surface-variant data-[level=1]:bg-[color-mix(in_srgb,var(--brand)_40%,var(--surface-variant))] data-[level=2]:bg-[color-mix(in_srgb,var(--brand)_65%,var(--surface-variant))] data-[level=3]:bg-brand data-[level=4]:bg-(--pop-fill)';

/** Mapa de calor: dias nas linhas, faixas de horário nas colunas. */
export default function Heatmap({
  rows,
  columns,
  values,
  highlightRow,
  highlightColumns,
  ariaLabel = 'Seguidores online por dia e horário'
}: HeatmapProps) {
  const style = { '--cols': columns.length + 1 } as CSSProperties;
  return (
    <div className="flex flex-col gap-2" style={style} role="table" aria-label={ariaLabel}>
      <div className={HEAT_ROW} role="row">
        <span className="sr-only">Dia</span>
        {columns.map((c, i) => (
          <span key={c} role="columnheader" className="text-muted font-mono text-[0.75rem] text-center data-[hot=true]:text-pop-text" data-hot={highlightColumns?.includes(c) ?? false} style={{ gridColumn: i + 2 }}>
            {c}
          </span>
        ))}
      </div>
      {rows.map((r, ri) => (
        <div key={r} className={HEAT_ROW} role="row">
          <span role="rowheader" className="text-muted font-mono text-[0.75rem] text-left data-[hot=true]:text-pop-text" data-hot={highlightRow === r}>
            {r}
          </span>
          {values[ri].map((level, ci) => (
            <i key={ci} role="cell" className={HEAT_CELL} data-level={level} aria-label={`${r} ${columns[ci]}: nível ${level} de 4`} />
          ))}
        </div>
      ))}
    </div>
  );
}
