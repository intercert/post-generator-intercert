import type { HourBarsProps } from './types';

/** Barras verticais pequenas, uma por horário. */
export default function HourBars({ hours, ariaLabel }: HourBarsProps) {
  return (
    <div className="flex items-end gap-2 min-h-24" role="img" aria-label={ariaLabel}>
      {hours.map((h) => (
        <div key={h.label} className="flex flex-col items-center gap-1">
          <i className="block w-3 rounded-lg bg-surface-variant data-[highlight=brand]:bg-brand data-[highlight=pop]:bg-(--pop-fill)" data-highlight={h.highlight} style={{ height: `${Math.round(h.level * 72) + 8}px` }} />
          <span className="text-muted font-mono text-[0.75rem] data-[highlight=pop]:text-pop-text" data-highlight={h.highlight}>
            {h.label}
          </span>
        </div>
      ))}
    </div>
  );
}
