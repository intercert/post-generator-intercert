import { LABEL } from '@/styles/painel';
import type { DrawerFieldProps } from './types';

/** Texto de apoio da ficha. */
const SUB = 'text-[0.8125rem] text-muted';

export default function DrawerField({ label, htmlFor, hint, children }: DrawerFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className={LABEL}>
        {label}
      </label>
      {children}
      {hint ? <small className={SUB}>{hint}</small> : null}
    </div>
  );
}
