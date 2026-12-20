'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useUsdRate } from '@/hooks/use-rate';
import RateNote from '@/components/ui/RateNote';
import { useState } from 'react';
import { PN_BAR, PN_BAR_START, PN_CARD_HEAD, PN_EMPTY, PN_EMPTY_H2, PN_EMPTY_P, PN_GRID, PN_KPI, PN_NOTE, PN_NUM, PN_PAGE, PN_TAB, PN_TABS, SPAN_12, SPAN_3, SPAN_6 } from '@/styles/painel';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import { useAccountData } from '@/hooks/use-account-data';
import LineChart from '@/components/ui/LineChart';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { formatInt, formatPercent } from '@/lib/format-number';
import MonthlyLimitCard from './MonthlyLimitCard';
import { formatUsd, USAGE_PERIODS, type UsageDay, type UsageGroup, type UsagePeriod, type UsageSummary } from '@/lib/ai/usage-view';

const PERIOD_LABELS: Record<UsagePeriod, string> = { '7d': '7 dias', '30d': '30 dias', '90d': '90 dias' };

/** Texto de apoio sob o número do cartão. */
const SUB = 'text-[0.8125rem] text-muted';
/** Células da tabela por tarefa e por provedor; a cor do texto vem de quem usa. */
const TH = 'border-b border-line px-3 py-2.5 text-right font-mono text-[0.6875rem] font-medium tracking-[0.06em] whitespace-nowrap text-muted uppercase first:pl-0 first:text-left';
const TD = 'border-b border-line px-3 py-2.5 text-right font-mono whitespace-nowrap tabular-nums first:pl-0 first:text-left first:[font-family:inherit]';

/** Custos de IA: quanto cada tarefa e cada provedor gastou (estimado), o gasto de hoje e o teto diário. */
export default function CostsView() {
  useUsdRate();
  const [period, setPeriod] = useState<UsagePeriod>('30d');
  const { state, reload } = useAccountData<UsageSummary>(`/api/ia/uso?periodo=${period}`);

  const bar = (
    <section className={PN_BAR} aria-label="Período">
      <div className={PN_BAR_START}>
        <div className={PN_TABS} role="tablist" aria-label="Período de análise">
          {USAGE_PERIODS.map((p) => (
            <button key={p} type="button" role="tab" className={PN_TAB} aria-selected={p === period} onClick={() => setPeriod(p)}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <span className={PN_NOTE}>Valores estimados pela tabela de preços do painel, não a fatura dos provedores.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/custos" />
        {bar}
        <MonthlyLimitCard />
        <LoadingGrid />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/custos" />
        <MonthlyLimitCard />
        <ErrorState message={state.message} onRetry={reload} />
      </main>
    );
  }

  const u = state.data;
  if (u.totals.calls === 0) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/custos" />
        {bar}
        <MonthlyLimitCard />
        <div className={PN_EMPTY}>
          <h2 className={PN_EMPTY_H2}>Nenhuma chamada de IA neste período</h2>
          <p className={PN_EMPTY_P}>Cada texto, imagem e análise de marca gerados pelo painel passam a aparecer aqui, com o provedor, o modelo e o custo estimado.</p>
        </div>
      </main>
    );
  }
  // Teto alcançado: a borda do cartão fica vermelha (o `!` vence a borda própria do Card)
  const todayAlert = u.today.reached ? ' border-danger!' : '';
  return (
    <main className={PN_PAGE}>
      <PageHeader href="/custos" />
      {bar}
      <MonthlyLimitCard />
      <Summary u={u} />
      <RateNote />
      <section className={PN_GRID} aria-label="Indicadores de custo">
        <Card className={`${SPAN_3} ${PN_KPI}`} label="Custo estimado no período">
          <Eyebrow>Custo no período</Eyebrow>
          <p className={PN_NUM}>{formatUsd(u.totals.costUsd)}</p>
          <span className={SUB}>
            {formatInt(u.totals.calls)} {u.totals.calls === 1 ? 'chamada' : 'chamadas'}, {formatInt(u.totals.failures)} {u.totals.failures === 1 ? 'falha' : 'falhas'}
          </span>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}${todayAlert}`} label="Gasto de hoje">
          <Eyebrow>Gasto de hoje</Eyebrow>
          <p className={PN_NUM}>{formatUsd(u.today.spentUsd)}</p>
          <span className={SUB}>Dia de São Paulo</span>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}${todayAlert}`} label="Teto diário">
          <Eyebrow>Teto diário</Eyebrow>
          <p className={PN_NUM}>{u.today.limitUsd === null ? 'Sem teto' : formatUsd(u.today.limitUsd)}</p>
          <span className={SUB}>
            {u.today.limitUsd === null
              ? 'Defina AI_DAILY_LIMIT_USD no servidor para limitar o gasto do dia.'
              : u.today.reached
                ? 'Alcançado: novos pedidos de IA são recusados até amanhã.'
                : `Ainda cabem ${formatUsd(u.today.remainingUsd)} hoje.`}
          </span>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`} label="Custo registrado">
          <Eyebrow>Com custo estimado</Eyebrow>
          <p className={PN_NUM}>{u.coverage.pct === null ? 'Sem dado' : formatPercent(u.coverage.pct)}</p>
          <span className={SUB}>
            {formatInt(u.coverage.withCost)} de {formatInt(u.coverage.succeeded)} chamadas que deram certo
          </span>
        </Card>

        <Card className={SPAN_12} label="Custo por dia">
          <div className={PN_CARD_HEAD}>
            <Eyebrow>Custo estimado por dia</Eyebrow>
          </div>
          <DayChart days={u.byDay} />
        </Card>

        <Card className={SPAN_6} label="Por tarefa">
          <div className={PN_CARD_HEAD}>
            <Eyebrow>Por tarefa</Eyebrow>
          </div>
          <GroupTable rows={u.byTask} first="Tarefa" />
        </Card>
        <Card className={SPAN_6} label="Por provedor">
          <div className={PN_CARD_HEAD}>
            <Eyebrow>Por provedor</Eyebrow>
          </div>
          <GroupTable rows={u.byProvider} first="Provedor" />
        </Card>
      </section>
    </main>
  );
}

function Summary({ u }: { u: UsageSummary }) {
  return (
    <Sentence>
      O painel gastou <Hot>{formatUsd(u.totals.costUsd)}</Hot> com IA em {PERIOD_LABELS[u.period]}
      {u.byTask[0] ? (
        <>
          , e <Underline>{u.byTask[0].label.toLowerCase()} foi a tarefa que mais pesou</Underline>
        </>
      ) : null}
      .
    </Sentence>
  );
}

/** "03/12" a partir de "2026-12-03". */
const shortDay = (day: string): string => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function DayChart({ days }: { days: readonly UsageDay[] }) {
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

function GroupTable({ rows, first }: { rows: readonly UsageGroup[]; first: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[0.875rem]">
        <thead>
          <tr>
            <th scope="col" className={TH}>
              {first}
            </th>
            <th scope="col" className={TH}>
              Chamadas
            </th>
            <th scope="col" className={TH}>
              Falhas
            </th>
            <th scope="col" className={TH}>
              Custo
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="[&:last-child>td]:border-b-0">
              <td className={`${TD} text-ink`}>{r.label}</td>
              <td className={`${TD} text-ink`}>{formatInt(r.calls)}</td>
              <td className={`${TD} ${r.failures > 0 ? 'text-danger' : 'text-ink'}`}>{formatInt(r.failures)}</td>
              <td className={`${TD} ${r.costUsd === null ? 'text-muted italic' : 'text-ink'}`}>{formatUsd(r.costUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
