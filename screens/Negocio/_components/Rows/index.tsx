import { CARD, HINT, btn } from '@/styles/agencia';
import type { RowsProps } from './types';

const H2 = 'font-display text-[1.25rem] font-semibold';

const ROW = 'flex flex-wrap items-end gap-3';

/** Lista de linhas com "Adicionar" e "Remover". */
export default function Rows<T>({ title, hint, add, items, max, empty, onChange, render }: RowsProps<T>) {
  return (
    <section className={`${CARD} gap-3`}>
      <h2 className={H2}>{title}</h2>
      <p className={HINT}>{hint}</p>
      {items.map((item, i) => (
        <div key={i} className={ROW}>
          {render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
          <button type="button" className={btn('danger', 'sm')} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remover a linha ${i + 1} de ${title}`}>
            Remover
          </button>
        </div>
      ))}
      <button type="button" className={`${btn('quiet', 'sm')} self-start`} disabled={items.length >= max} onClick={() => onChange([...items, empty])}>
        {add}
      </button>
    </section>
  );
}
