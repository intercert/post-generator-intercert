import Card from '@/components/ui/Card';
import { barPercent, countText, dayText, moneyText } from '@/lib/ads/view';
import { PN_NOTE, PN_SECTION_H2, SPAN_6 } from '@/styles/painel';
import type { BarsProps, DailyChartProps } from './types';

const short = (dia: string) => dayText(dia).slice(0, 5);

/** Uma barra por dia, uma medida só; passar o mouse (ou tocar) mostra o dia e o valor. */
function Bars({ title, days, text }: BarsProps) {
  const max = Math.max(0, ...days.map((d) => d.value ?? 0));
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[0.875rem] font-medium text-ink">{title}</span>
        <span className={PN_NOTE}>maior dia: {max ? text(max) : '—'}</span>
      </figcaption>
      <ul className="flex h-28 items-end gap-[2px] border-b border-line">
        {days.map((d, i) => (
          <li key={d.dia} tabIndex={0} aria-label={`${dayText(d.dia)}: ${text(d.value)}`} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
            <span className="block w-full max-w-10 rounded-t-[4px] bg-brand group-hover:opacity-75" style={{ height: `${barPercent(d.value, max)}%` }} />
            <span
              role="tooltip"
              className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border border-line bg-surface-high px-2 py-1 text-[0.75rem] whitespace-nowrap text-ink group-hover:block group-focus-visible:block ${i < days.length / 2 ? 'left-0' : 'right-0'}`}
            >
              {short(d.dia)}: {text(d.value)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between font-mono text-[0.6875rem] text-muted">
        <span>{short(days[0].dia)}</span>
        <span>{short(days[days.length - 1].dia)}</span>
      </div>
    </figure>
  );
}

/** Gasto e resultado dia a dia, em dois gráficos separados (escalas diferentes não dividem o mesmo eixo). */
export default function DailyChart({ dias, moeda }: DailyChartProps) {
  // O resultado que mais importa entre os que a Meta informou
  const metric = (
    [
      ['conversas', 'Conversas por dia'],
      ['compras', 'Compras por dia'],
      ['visitas', 'Visitas à página por dia'],
      ['cliquesNoLink', 'Cliques no link por dia']
    ] as const
  ).find(([key]) => dias.some((d) => d[key]));

  return (
    <Card className={SPAN_6} label="Dia a dia">
      <h2 className={PN_SECTION_H2}>Dia a dia</h2>
      <Bars title="Gasto por dia" days={dias.map((d) => ({ dia: d.dia, value: d.gasto }))} text={(v) => moneyText(v, moeda)} />
      {metric && <Bars title={metric[1]} days={dias.map((d) => ({ dia: d.dia, value: d[metric[0]] }))} text={countText} />}
    </Card>
  );
}
