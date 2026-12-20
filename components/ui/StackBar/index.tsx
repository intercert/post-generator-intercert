import type { StackBarProps } from './types';

/** Barra horizontal com um ou dois trechos (como homens e mulheres). */
export default function StackBar({ parts, max = 100 }: StackBarProps) {
  return (
    <div className="flex h-4 overflow-hidden rounded-full bg-surface-variant">
      {parts.map((p, i) => (
        <i key={i} className="block h-full data-[color=brand]:bg-brand data-[color=pop]:bg-(--pop-fill) data-[color=muted]:bg-line-strong" data-color={p.color} style={{ width: `${(p.value / max) * 100}%` }} />
      ))}
    </div>
  );
}
