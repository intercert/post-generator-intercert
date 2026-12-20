import type { CSSProperties } from 'react';
import { CP_FIELD, CP_HINT, CP_LABEL, CP_SEG, CP_SEG_FACE, CP_SEG_INPUT, CP_SEG_NOTE, CP_SEG_OPT } from '@/styles/criar-post';
import type { SegmentedProps } from './types';

/**
 * Controle segmentado em pílula, feito de botões de rádio nativos (teclado e leitor de tela funcionam sem código extra).
 * `tone="quiet"` marca a opção escolhida com o cinza do cartão, para o azul ficar só no que é decisão principal.
 */
export default function Segmented<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  tone = 'primary',
  wrap = false,
  hint
}: SegmentedProps<T>) {
  return (
    <fieldset className={CP_FIELD}>
      <legend className={CP_LABEL}>{legend}</legend>
      <div className={CP_SEG} data-tone={tone} data-wrap={wrap} style={{ '--n': options.length } as CSSProperties}>
        {options.map((o) => (
          <label key={o.value} className={CP_SEG_OPT}>
            <input
              className={CP_SEG_INPUT}
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
            />
            <span className={CP_SEG_FACE}>
              {o.label}
              {o.note && <small className={CP_SEG_NOTE}>{o.note}</small>}
            </span>
          </label>
        ))}
      </div>
      {hint && <p className={CP_HINT}>{hint}</p>}
    </fieldset>
  );
}
