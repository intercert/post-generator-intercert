import { useEffect, useId, useRef, useState } from 'react';
import type { CopyState } from '@/lib/generate/screen-types';
import { cn } from '@/lib/utils';
import { BTN_OK, BTN_QUIET_SM, CAPTION_HEAD, INPUT, LABEL, TEXTAREA } from '@/styles/geral';

/** Fonte monoespaçada para prompts em JSON. */
const MONO = 'font-[family-name:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] text-[0.8125rem] leading-normal';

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
    <div className="flex flex-col gap-2">
      <div className={cn(CAPTION_HEAD, 'items-center mb-0')}>
        <label className={LABEL} htmlFor={id}>
          {label}
        </label>
        <button type="button" className={cn(BTN_QUIET_SM, state === 'copied' && BTN_OK)} onClick={copy}>
          {state === 'copied' ? 'Copiado' : state === 'failed' ? 'Não foi possível copiar' : 'Copiar'}
        </button>
      </div>
      <textarea
        id={id}
        className={cn(INPUT, TEXTAREA, mono && MONO)}
        style={{ minHeight: 0 }}
        rows={rows}
        value={value}
        readOnly
      />
      <p className="text-[0.875rem] text-muted">{hint}</p>
    </div>
  );
}
