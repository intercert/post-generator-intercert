'use client';

import './custos.css';
import { useState } from 'react';
import { ErrorState, LoadingGrid } from '@/app/_conta/AccountStates';
import { useAccountData } from '@/app/_conta/use-account-data';
import { LineChart } from '@/components/painel/charts';
import { Card, Eyebrow, Hot, Sentence, Underline } from '@/components/painel/ui';
import { formatInt, formatPercent } from '@/lib/format-number';
import { formatUsd, USAGE_PERIODS, type UsageDay, type UsageGroup, type UsagePeriod, type UsageSummary } from '@/lib/ai/usage-view';

const PERIOD_LABELS: Record<UsagePeriod, string> = { '7d': '7 dias', '30d': '30 dias', '90d': '90 dias' };

/** Custos de IA: quanto cada tarefa e cada provedor gastou (estimado), o gasto de hoje e o teto diário. */
export default function CostsView() {
  const [period, setPeriod] = useState<UsagePeriod>('30d');
  const { state, reload } = useAccountData<UsageSummary>(`/api/ia/uso?periodo=${period}`);

  const bar = (
    <section className="pn-bar" aria-label="Período">
      <div className="pn-bar-start">
        <div className="pn-tabs" role="tablist" aria-label="Período de análise">
          {USAGE_PERIODS.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={p === period} onClick={() => setPeriod(p)}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <span className="pn-note">Valores estimados pela tabela de preços do painel, não a fatura dos provedores.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className="pn-page">
        {bar}
        <LoadingGrid />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className="pn-page">
        <ErrorState message={state.message} onRetry={reload} />
      </main>
    );
  }

  const u = state.data;
  if (u.totals.calls === 0) {
    return (
      <main className="pn-page">
        {bar}
        <div className="pn-empty">
          <h2>Nenhuma chamada de IA neste período</h2>
          <p>Cada texto, imagem e análise de marca gerados pelo painel passam a aparecer aqui, com o provedor, o modelo e o custo estimado.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="pn-page">
      {bar}
      <Summary u={u} />
      <section className="pn-grid" aria-label="Indicadores de custo">
        <Card className="pn-span-3 pn-kpi" label="Custo estimado no período">
          <Eyebrow>Custo no período</Eyebrow>
          <p className="pn-num">{formatUsd(u.totals.costUsd)}</p>
          <span className="cs-sub">
            {formatInt(u.totals.calls)} {u.totals.calls === 1 ? 'chamada' : 'chamadas'}, {formatInt(u.totals.failures)} {u.totals.failures === 1 ? 'falha' : 'falhas'}
          </span>
        </Card>
        <Card className={`pn-span-3 pn-kpi${u.today.reached ? ' cs-alert' : ''}`} label="Gasto de hoje">
          <Eyebrow>Gasto de hoje</Eyebrow>
          <p className="pn-num">{formatUsd(u.today.spentUsd)}</p>
          <span className="cs-sub">Dia de São Paulo</span>
        </Card>
        <Card className={`pn-span-3 pn-kpi${u.today.reached ? ' cs-alert' : ''}`} label="Teto diário">
          <Eyebrow>Teto diário</Eyebrow>
          <p className="pn-num">{u.today.limitUsd === null ? 'Sem teto' : formatUsd(u.today.limitUsd)}</p>
          <span className="cs-sub">
            {u.today.limitUsd === null
              ? 'Defina AI_DAILY_LIMIT_USD no servidor para limitar o gasto do dia.'
              : u.today.reached
                ? 'Alcançado: novos pedidos de IA são recusados até amanhã.'
                : `Ainda cabem ${formatUsd(u.today.remainingUsd)} hoje.`}
          </span>
        </Card>
        <Card className="pn-span-3 pn-kpi" label="Custo registrado">
          <Eyebrow>Com custo estimado</Eyebrow>
          <p className="pn-num">{u.coverage.pct === null ? 'Sem dado' : formatPercent(u.coverage.pct)}</p>
          <span className="cs-sub">
            {formatInt(u.coverage.withCost)} de {formatInt(u.coverage.succeeded)} chamadas que deram certo
          </span>
        </Card>

        <Card className="pn-span-12" label="Custo por dia">
          <div className="pn-card-head">
            <Eyebrow>Custo estimado por dia</Eyebrow>
          </div>
          <DayChart days={u.byDay} />
        </Card>

        <Card className="pn-span-6" label="Por tarefa">
          <div className="pn-card-head">
            <Eyebrow>Por tarefa</Eyebrow>
          </div>
          <GroupTable rows={u.byTask} first="Tarefa" />
        </Card>
        <Card className="pn-span-6" label="Por provedor">
          <div className="pn-card-head">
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
    <div className="cs-table-wrap">
      <table className="cs-table">
        <thead>
          <tr>
            <th scope="col">{first}</th>
            <th scope="col">Chamadas</th>
            <th scope="col">Falhas</th>
            <th scope="col">Custo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{r.label}</td>
              <td>{formatInt(r.calls)}</td>
              <td className={r.failures > 0 ? 'cs-fail' : undefined}>{formatInt(r.failures)}</td>
              <td className={r.costUsd === null ? 'cs-nodata' : undefined}>{formatUsd(r.costUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
