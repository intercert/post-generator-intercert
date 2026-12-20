import type { RetentionProps } from './types';

/** Funil de retenção de um story: quanto do público ainda via em cada quadro. */
export default function Retention({ values }: RetentionProps) {
  return (
    <div className="flex items-end gap-1.5 min-h-[52px]" role="img" aria-label={`Retenção por quadro: ${values.map((v) => `${v}%`).join(', ')}`}>
      {values.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-stretch gap-1 text-center">
          <i className="block rounded-md bg-brand" style={{ height: `${Math.max(v * 0.4, 4)}px` }} />
          <span className="text-muted font-mono text-[0.6875rem]">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}
