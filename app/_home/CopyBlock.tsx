import { useEffect, useId, useRef, useState } from 'react';
import type { CopyState } from './types';

export default function CopyBlock({
  label,
  hint,
  value,
  mono = false,
  rows = 5
}: {
  label: string;
  hint: string;
  value: string;
  mono?: boolean;
  rows?: number;
}) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    timer.current = setTimeout(() => setState('idle'), 2500);
  }

  return (
    <div className="copyblock">
      <div className="caption-head">
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <button type="button" className={`btn btn-small btn-quiet${state === 'copied' ? ' btn-ok' : ''}`} onClick={copy}>
          {state === 'copied' ? 'Copiado' : state === 'failed' ? 'Não foi possível copiar' : 'Copiar'}
        </button>
      </div>
      <textarea
        id={id}
        className={`input textarea${mono ? ' mono' : ''}`}
        style={{ minHeight: 0 }}
        rows={rows}
        value={value}
        readOnly
      />
      <p className="hint">{hint}</p>
    </div>
  );
}
