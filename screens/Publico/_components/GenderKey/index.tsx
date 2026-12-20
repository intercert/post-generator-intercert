import type { GenderKeyProps } from './types';

const KEY_DOT = 'inline-block h-2 w-2 rounded-full';

/** Legenda de cores de homens e mulheres. */
export default function GenderKey({ menPct, womenPct }: GenderKeyProps) {
  return (
    <div className="flex flex-wrap gap-4 text-muted text-[0.75rem]">
      <span className="inline-flex items-center gap-1.5">
        <i className={`${KEY_DOT} bg-brand`} data-color="brand" /> Homens ({menPct}%)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={`${KEY_DOT} bg-(--pop-fill)`} data-color="pop" /> Mulheres ({womenPct}%)
      </span>
    </div>
  );
}
