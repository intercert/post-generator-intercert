'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useUsdRate } from '@/hooks/use-rate';
import RateNote from '@/components/ui/RateNote';
import { useState } from 'react';
import {
  PN_BAR,
  PN_BAR_START,
  PN_CARD_HEAD,
  PN_EMPTY,
  PN_EMPTY_H2,
  PN_EMPTY_P,
  PN_GRID,
  PN_KPI,
  PN_NOTE,
  PN_NUM,
  PN_PAGE,
  PN_TAB,
  PN_TABS,
  SPAN_12,
  SPAN_3,
  SPAN_6
} from '@/styles/painel';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import { useAccountData } from '@/hooks/use-account-data';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import { formatInt, formatPercent } from '@/lib/format-number';
import { formatUsd, USAGE_PERIODS, type UsagePeriod, type UsageSummary } from '@/lib/ai/usage-view';
import DayChart from './_components/DayChart';
import GroupTable from './_components/GroupTable';
import MonthlyLimitCard from './_components/MonthlyLimitCard';
import Summary from './_components/Summary';
import { PERIOD_LABELS } from './period';

/** Texto de apoio sob o número do cartão. */
const SUB = 'text-[0.8125rem] text-muted';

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
