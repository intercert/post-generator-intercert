import { smoothPath } from '@/lib/charts';
import { toPoints } from '@/lib/charts';
import type { LineChartProps } from './types';

/** Linha do período atual com área em degradê e ponto brilhante no fim; o período anterior vai tracejado. */
export default function LineChart({
  series,
  previous,
  labels,
  ariaLabel,
  id,
  compact = false
}: LineChartProps) {
  const W = 748;
  const all = [...series, ...(previous ?? [])];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const cur = toPoints(series, W, 22, 175, min, max);
  const prev = previous ? toPoints(previous, W, 22, 175, min, max) : [];
  const line = smoothPath(cur);
  const last = cur[cur.length - 1];
  return (
    <div className="w-full" data-compact={compact}>
      <svg viewBox="0 0 760 200" className={compact ? 'block w-full h-24 overflow-visible' : 'block w-full h-56 overflow-visible'} role="img" aria-label={ariaLabel}>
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
        <div className="flex justify-between pt-2 text-muted font-mono text-[0.75rem]">
          {labels.map((l, i) => (
            <span key={`${l}-${i}`} className="data-[last=true]:text-ink" data-last={i === labels.length - 1}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
