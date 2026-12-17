import type { CSSProperties } from 'react';

// Gráficos do painel em SVG e CSS próprios, sem biblioteca. As cores vêm das variáveis do tema.

/** Caminho suave (Catmull-Rom convertido em Bézier) por uma lista de pontos. */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Leva uma série para pontos em uma caixa; `min` e `max` comuns deixam duas séries comparáveis. */
export function toPoints(series: readonly number[], width: number, top: number, bottom: number, min: number, max: number): [number, number][] {
  const span = max - min || 1;
  return series.map((v, i) => [series.length === 1 ? width : (i * width) / (series.length - 1), bottom - ((v - min) / span) * (bottom - top)]);
}

/** Linha do período atual com área em degradê e ponto brilhante no fim; o período anterior vai tracejado. */
export function LineChart({
  series,
  previous,
  labels,
  ariaLabel,
  id,
  compact = false
}: {
  series: readonly number[];
  previous?: readonly number[];
  labels: readonly string[];
  ariaLabel: string;
  id: string;
  /** Versão baixa, sem datas embaixo, para dentro de um cartão pequeno. */
  compact?: boolean;
}) {
  const W = 748;
  const all = [...series, ...(previous ?? [])];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const cur = toPoints(series, W, 22, 175, min, max);
  const prev = previous ? toPoints(previous, W, 22, 175, min, max) : [];
  const line = smoothPath(cur);
  const last = cur[cur.length - 1];
  return (
    <div className="pn-line" data-compact={compact}>
      <svg viewBox="0 0 760 200" className="pn-line-svg" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {prev.length > 0 && <path d={smoothPath(prev)} fill="none" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="4 4" />}
        <path d={`${line} L ${last[0]} 195 L 0 195 Z`} fill={`url(#${id}-fade)`} />
        <path d={line} fill="none" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r="5" fill="var(--brand)" filter={`url(#${id}-glow)`} />
        <circle cx={last[0]} cy={last[1]} r="2.5" fill="#fff" />
      </svg>
      {!compact && (
        <div className="pn-line-axis">
          {labels.map((l, i) => (
            <span key={`${l}-${i}`} data-last={i === labels.length - 1}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Linha pequena de cartão de indicador. */
export function Sparkline({ series, tone }: { series: readonly number[]; tone: 'up' | 'down' | 'neutral' }) {
  const pts = toPoints(series, 92, 4, 28, Math.min(...series), Math.max(...series));
  const color = tone === 'up' ? 'var(--pop-text)' : tone === 'down' ? 'var(--danger)' : 'var(--brand-text)';
  return (
    <svg className="pn-spark" width="96" height="32" viewBox="-2 0 96 32" aria-hidden="true">
      <path d={smoothPath(pts)} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Barras verticais pequenas, uma por horário. */
export function HourBars({ hours, ariaLabel }: { hours: readonly { label: string; level: number; highlight: 'none' | 'brand' | 'pop' }[]; ariaLabel: string }) {
  return (
    <div className="pn-hours" role="img" aria-label={ariaLabel}>
      {hours.map((h) => (
        <div key={h.label} className="pn-hour">
          <i data-highlight={h.highlight} style={{ height: `${Math.round(h.level * 72) + 8}px` }} />
          <span data-highlight={h.highlight}>{h.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Barra horizontal com um ou dois trechos (como homens e mulheres). */
export function StackBar({ parts, max = 100 }: { parts: readonly { value: number; color: 'brand' | 'pop' | 'muted' }[]; max?: number }) {
  return (
    <div className="pn-stack">
      {parts.map((p, i) => (
        <i key={i} data-color={p.color} style={{ width: `${(p.value / max) * 100}%` }} />
      ))}
    </div>
  );
}

/** Mapa de calor: dias nas linhas, faixas de horário nas colunas. */
export function Heatmap({
  rows,
  columns,
  values,
  highlightRow,
  highlightColumns,
  ariaLabel = 'Seguidores online por dia e horário'
}: {
  rows: readonly string[];
  columns: readonly string[];
  values: readonly (readonly number[])[];
  highlightRow?: string;
  highlightColumns?: readonly string[];
  ariaLabel?: string;
}) {
  const style = { '--cols': columns.length + 1 } as CSSProperties;
  return (
    <div className="pn-heat" style={style} role="table" aria-label={ariaLabel}>
      <div className="pn-heat-row" role="row">
        <span className="sr-only">Dia</span>
        {columns.map((c, i) => (
          <span key={c} role="columnheader" className="pn-heat-col" data-hot={highlightColumns?.includes(c) ?? false} style={{ gridColumn: i + 2 }}>
            {c}
          </span>
        ))}
      </div>
      {rows.map((r, ri) => (
        <div key={r} className="pn-heat-row" role="row">
          <span role="rowheader" className="pn-heat-day" data-hot={highlightRow === r}>
            {r}
          </span>
          {values[ri].map((level, ci) => (
            <i key={ci} role="cell" data-level={level} aria-label={`${r} ${columns[ci]}: nível ${level} de 4`} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Funil de retenção de um story: quanto do público ainda via em cada quadro. */
export function Retention({ values }: { values: readonly number[] }) {
  return (
    <div className="pn-retention" role="img" aria-label={`Retenção por quadro: ${values.map((v) => `${v}%`).join(', ')}`}>
      {values.map((v, i) => (
        <div key={i} className="pn-retention-col">
          <i style={{ height: `${Math.max(v * 0.4, 4)}px` }} />
          <span>{i + 1}</span>
        </div>
      ))}
    </div>
  );
}
