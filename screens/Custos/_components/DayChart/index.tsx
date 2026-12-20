import LineChart from '@/components/ui/LineChart';
import { formatUsd } from '@/lib/ai/usage-view';
import type { DayChartProps } from './types';

/** "03/12" a partir de "2026-12-03". */
const shortDay = (day: string): string => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export default function DayChart({ days }: DayChartProps) {
  if (days.length < 2) return null;
  // Poucas datas no eixo: o gráfico espalha as etiquetas por igual, então 5 pontos igualmente espaçados batem com a linha
  const picks = Array.from({ length: 5 }, (_, i) => days[Math.round((i * (days.length - 1)) / 4)]);
  const total = days.reduce((sum, d) => sum + d.costUsd, 0);
  return (
    <LineChart
      id="custos-dia"
      series={days.map((d) => d.costUsd)}
      labels={picks.map((d) => shortDay(d.day))}
      ariaLabel={`Custo estimado por dia, de ${shortDay(days[0].day)} a ${shortDay(days[days.length - 1].day)}, no total ${formatUsd(total)}`}
    />
  );
}
