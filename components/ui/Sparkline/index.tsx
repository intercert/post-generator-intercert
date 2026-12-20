import { smoothPath } from '@/lib/charts';
import { toPoints } from '@/lib/charts';
import type { SparklineProps } from './types';

/** Linha pequena de cartão de indicador. */
export default function Sparkline({ series, tone }: SparklineProps) {
  const pts = toPoints(series, 92, 4, 28, Math.min(...series), Math.max(...series));
  const color = tone === 'up' ? 'var(--pop-text)' : tone === 'down' ? 'var(--danger)' : 'var(--brand-text)';
  return (
    <svg className="flex-none" width="96" height="32" viewBox="-2 0 96 32" aria-hidden="true">
      <path d={smoothPath(pts)} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
