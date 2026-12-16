'use client';

import Link from 'next/link';
import { useState } from 'react';
import CollectBar from '@/app/_conta/CollectBar';
import { ErrorState, LoadingGrid, RefusedNote } from '@/app/_conta/AccountStates';
import { useAccountData } from '@/app/_conta/use-account-data';
import { HourBars, LineChart, Sparkline } from '@/components/painel/charts';
import { Card, DemoNote, Eyebrow, Hot, InsightChip, NoDataState, Sentence, Underline } from '@/components/painel/ui';
import { ICON_ARROW, ICON_CALENDAR_SMALL } from '@/components/nav-icons';
import { longLabel, type MetricBlock, type OverviewResponse } from '@/lib/account-view';
import { formatCompact, formatDelta, formatInt } from '@/lib/format-number';
import { MOCK_POSTS, overviewFor, PERIODS, POST_KIND_LABELS, topPostsByReach, type PeriodId } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';

/** Visão geral da conta: dados de exemplo quando o modo está ligado; senão, os números reais da Meta. */
export default function OverviewView() {
  const { demo } = useDemoMode();
  return demo ? <DemoOverview /> : <RealOverview />;
}

/** A visão geral com os dados de exemplo: a frase do período, o gráfico de alcance, os indicadores e o que mais alcançou. */
function DemoOverview() {
  const [period, setPeriod] = useState<PeriodId>('30d');

  const o = overviewFor(period);
  const days = PERIODS.find((p) => p.id === period)?.days ?? 30;
  const top = topPostsByReach(4, MOCK_POSTS);

  return (
    <main className="pn-page">
      <DemoNote />

      <section className="pn-bar" aria-label="Período">
        <div className="pn-bar-start">
          <div className="pn-tabs" role="tablist" aria-label="Período de análise">
            {PERIODS.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={p.id === period} onClick={() => setPeriod(p.id)}>
                {p.label}
              </button>
            ))}
            <button type="button" role="tab" aria-selected={false} disabled title="Escolher datas livres chega com os relatórios" style={{ opacity: 0.55, cursor: 'not-allowed' }}>
              {ICON_CALENDAR_SMALL}
              Escolher datas
            </button>
          </div>
          <span className="pn-note">{o.compareText}</span>
        </div>
        <Link href="/posts" className="pn-ghost">
          <kbd>G depois P</kbd>
          Ir para Posts
        </Link>
      </section>

      <Sentence>
        A conta cresceu <Hot>{o.followersGained} seguidores</Hot> nos últimos {days} dias, e os <Underline>{o.topKind} foram o que mais alcançou</Underline>.
      </Sentence>

      <section className="pn-grid" aria-label="Indicadores principais">
        <Card className="pn-span-8 pn-row-2" label="Alcance por dia">
          <div className="pn-card-head">
            <div>
              <div className="pn-card-title">
                <Eyebrow>Alcance por dia</Eyebrow>
                <InsightChip>{o.peak}</InsightChip>
              </div>
              <div className="pn-big" style={{ marginTop: 8 }}>
                <p className="pn-num">{o.reach.value}</p>
                <span className="pn-delta" data-tone={o.reach.tone}>
                  {o.reach.tone === 'up' ? '↗' : '↘'} {o.reach.delta}
                </span>
              </div>
            </div>
            <div className="pn-legend">
              <span>
                <i /> Atual
              </span>
              <span>
                <i data-kind="previous" /> {days} dias antes
              </span>
            </div>
          </div>
          <LineChart id="ov-reach" series={o.reach.series} previous={o.reach.previous} labels={o.reach.labels} ariaLabel={`Gráfico de alcance diário nos últimos ${days} dias`} />
        </Card>

        {o.kpis.slice(0, 2).map((k) => (
          <Card key={k.id} className="pn-span-4 pn-kpi">
            <div className="pn-card-head">
              <Eyebrow>{k.label}</Eyebrow>
              <span className="pn-delta" data-tone={k.tone === 'neutral' ? 'up' : k.tone}>
                {k.tone === 'up' ? '↗ ' : ''}
                {k.note}
              </span>
            </div>
            <div className="pn-kpi-foot">
              <p className="pn-num pn-num-md">{k.value}</p>
              <Sparkline series={k.series} tone={k.id === 'interacoes' ? 'up' : 'neutral'} />
            </div>
          </Card>
        ))}

        <Card className="pn-span-4 pn-kpi">
          <div className="pn-card-head">
            <Eyebrow>{o.kpis[2].label}</Eyebrow>
            <span className="pn-delta" data-tone={o.kpis[2].tone === 'neutral' ? 'up' : o.kpis[2].tone}>
              {o.kpis[2].tone === 'up' ? '↗ ' : '↘ '}
              {o.kpis[2].note}
            </span>
          </div>
          <div className="pn-kpi-foot">
            <p className="pn-num pn-num-md">{o.kpis[2].value}</p>
            <Sparkline series={o.kpis[2].series} tone={o.kpis[2].tone} />
          </div>
        </Card>

        <Card className="pn-span-8 pn-online" label="Quando seus seguidores estão online">
          <div className="pn-online-text">
            <Eyebrow>Quando seus seguidores estão online</Eyebrow>
            <h3>
              <span className="pn-pop">{o.online.best}</span>{' '}
              é o melhor horário
            </h3>
            <p>Média de {o.online.average.toLocaleString('pt-BR')} seguidores ativos nesse intervalo.</p>
          </div>
          <HourBars hours={o.online.hours} ariaLabel="Atividade por horário, das 9h às 23h" />
        </Card>
      </section>

      <section aria-label="O que mais alcançou neste período" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="pn-section-head">
          <h2>O que mais alcançou neste período</h2>
          <Link href="/posts" className="pn-link">
            Ver todos os posts
            {ICON_ARROW}
          </Link>
        </div>
        <div className="pn-strip">
          {top.map((post, i) => (
            <Card key={post.id} className="pn-tile">
              <div className="pn-art" data-tone={post.tone}>
                <div className="pn-art-row">
                  <span className="pn-chip" data-kind="tipo">
                    {POST_KIND_LABELS[post.kind]}
                  </span>
                  {i === 0 && (
                    <span className="pn-chip" data-kind="best">
                      Melhor
                    </span>
                  )}
                </div>
                <p className="pn-art-title">{post.title}</p>
              </div>
              <div className="pn-tile-foot">
                <span>{post.date}</span>
                <strong>{formatCompact(post.reach)}</strong>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------- números reais

const PERIOD_OPTIONS: readonly { id: PeriodId; label: string }[] = [
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: '90d', label: '90 dias' }
];

/** Texto e tom da diferença contra o período anterior; sem comparação possível, diz isso em vez de inventar. */
function deltaOf(block: Pick<MetricBlock, 'deltaPercent'>): { text: string; tone: 'up' | 'down' | undefined } {
  if (block.deltaPercent === null) return { text: 'sem comparação', tone: undefined };
  return { text: `${block.deltaPercent >= 0 ? '↗ ' : '↘ '}${formatDelta(block.deltaPercent)}`, tone: block.deltaPercent >= 0 ? 'up' : 'down' };
}

/** "Sem dado" no lugar do zero que a Meta não mandou. */
function valueOf(total: number | null, compact = false): string {
  if (total === null) return 'Sem dado';
  return compact ? formatCompact(total) : formatInt(total);
}

function coverage(block: MetricBlock, days: number): string | null {
  return block.daysWithData > 0 && block.daysWithData < days ? `${block.daysWithData} de ${days} dias com dado` : null;
}

function KpiCard({ label, block, days }: { label: string; block: MetricBlock; days: number }) {
  const d = deltaOf(block);
  const note = coverage(block, days);
  return (
    <Card className="pn-span-4 pn-kpi">
      <div className="pn-card-head">
        <Eyebrow>{label}</Eyebrow>
        <span className="pn-delta" data-tone={d.tone}>
          {d.text}
        </span>
      </div>
      <div className="pn-kpi-foot">
        <p className="pn-num pn-num-md">{valueOf(block.total)}</p>
        {block.series.length >= 2 && <Sparkline series={block.series} tone={d.tone ?? 'neutral'} />}
      </div>
      {note && <span className="pn-note">{note}</span>}
    </Card>
  );
}

function RealOverview() {
  const [period, setPeriod] = useState<PeriodId>('30d');
  const { state, reload } = useAccountData<OverviewResponse>(`/api/conta/visao-geral?periodo=${period}`);

  const bar = (
    <section className="pn-bar" aria-label="Período">
      <div className="pn-bar-start">
        <div className="pn-tabs" role="tablist" aria-label="Período de análise">
          {PERIOD_OPTIONS.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={p.id === period} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <Link href="/posts" className="pn-ghost">
        <kbd>G depois P</kbd>
        Ir para Posts
      </Link>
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

  const o = state.data;
  if (!o.conta.conectada) {
    return (
      <main className="pn-page">
        <NoDataState title="Conecte o Instagram para ver a conta">Depois de conectar, o painel coleta os números da conta todo dia.</NoDataState>
      </main>
    );
  }
  if (o.coletadoEm === null) {
    return (
      <main className="pn-page">
        <RefusedNote estado={o.conta.estado} />
        <NoDataState>A primeira coleta traz os últimos 30 dias da conta. Ela roda todo dia sozinha, ou agora, pelo botão abaixo.</NoDataState>
        <CollectBar coletadoEm={null} onDone={reload} />
      </main>
    );
  }

  const peakNote = o.online ? `Mais seguidores online às ${o.online.best}` : null;
  const reach = deltaOf(o.reach);
  const reachCoverage = coverage(o.reach, o.dias);

  return (
    <main className="pn-page">
      <RefusedNote estado={o.conta.estado} />
      {bar}
      <span className="pn-note">
        Comparando com os {o.dias} dias antes ({longLabel(o.anteriorDesde)} a {longLabel(o.anteriorAte)})
        {o.diasProvisorios > 0 ? ` · ${o.diasProvisorios} ${o.diasProvisorios === 1 ? 'dia ainda é provisório' : 'dias ainda são provisórios'}: a Meta pode ajustar os números em até 48 horas` : ''}
      </span>
      <CollectBar coletadoEm={o.coletadoEm} onDone={reload} />

      <Sentence>
        {o.followers.gained !== null ? (
          <>
            A conta ganhou <Hot>{formatInt(o.followers.gained)} seguidores</Hot> nos últimos {o.dias} dias
            {o.reach.deltaPercent !== null && (
              <>
                , e o alcance <Underline>{o.reach.deltaPercent >= 0 ? 'subiu' : 'caiu'} {formatDelta(Math.abs(o.reach.deltaPercent)).replace('+', '')}</Underline>
              </>
            )}
            .
          </>
        ) : (
          <>Veja como a conta andou nos últimos {o.dias} dias.</>
        )}
      </Sentence>

      <section className="pn-grid" aria-label="Indicadores principais">
        <Card className="pn-span-8 pn-row-2" label="Alcance por dia">
          <div className="pn-card-head">
            <div>
              <div className="pn-card-title">
                <Eyebrow>Alcance por dia</Eyebrow>
                {peakNote && <InsightChip>{peakNote}</InsightChip>}
              </div>
              <div className="pn-big" style={{ marginTop: 8 }}>
                <p className="pn-num">{valueOf(o.reach.total, true)}</p>
                <span className="pn-delta" data-tone={reach.tone}>
                  {reach.text}
                </span>
              </div>
              {reachCoverage && <span className="pn-note">{reachCoverage}</span>}
            </div>
            <div className="pn-legend">
              <span>
                <i /> Atual
              </span>
              <span>
                <i data-kind="previous" /> {o.dias} dias antes
              </span>
            </div>
          </div>
          {o.reach.series.length >= 2 ? (
            <LineChart
              id="ov-reach"
              series={o.reach.series}
              previous={o.reach.previousSeries.length >= 2 ? o.reach.previousSeries : undefined}
              labels={o.labels}
              ariaLabel={`Gráfico de alcance diário nos últimos ${o.dias} dias`}
            />
          ) : (
            <p className="pn-note">Sem dado de alcance suficiente neste período para desenhar o gráfico.</p>
          )}
        </Card>

        <KpiCard label="Interações" block={o.interactions} days={o.dias} />

        <Card className="pn-span-4 pn-kpi">
          <div className="pn-card-head">
            <Eyebrow>Seguidores</Eyebrow>
            <span className="pn-delta" data-tone={o.followers.gained === null ? undefined : 'up'}>
              {o.followers.gained === null ? 'sem dado de novos' : `+${formatInt(o.followers.gained)} no período`}
            </span>
          </div>
          <div className="pn-kpi-foot">
            <p className="pn-num pn-num-md">{valueOf(o.followers.total)}</p>
            {o.followers.series.length >= 2 && <Sparkline series={o.followers.series} tone="neutral" />}
          </div>
        </Card>

        <KpiCard label="Toques no perfil" block={o.profileTaps} days={o.dias} />

        <Card className="pn-span-8 pn-online" label="Quando seus seguidores estão online">
          {o.online ? (
            <>
              <div className="pn-online-text">
                <Eyebrow>Quando seus seguidores estão online</Eyebrow>
                <h3>
                  <span className="pn-pop">{o.online.best}</span> é o melhor horário
                </h3>
                <p>Média de {o.online.average.toLocaleString('pt-BR')} seguidores ativos nesse intervalo.</p>
              </div>
              <HourBars hours={o.online.hours} ariaLabel="Seguidores online por faixa de 3 horas" />
            </>
          ) : (
            <div className="pn-online-text">
              <Eyebrow>Quando seus seguidores estão online</Eyebrow>
              <h3>Sem dado ainda</h3>
              <p>Os horários chegam com a leitura semanal do público.</p>
            </div>
          )}
        </Card>
      </section>

      {o.avisos.length > 0 && (
        <p className="pn-note" role="note">
          {o.avisos[0]}
        </p>
      )}

      {o.topPosts && o.topPosts.length > 0 && (
        <section aria-label="O que mais alcançou neste período" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="pn-section-head">
            <h2>O que mais alcançou neste período</h2>
            <Link href="/posts" className="pn-link">
              Ver todos os posts
              {ICON_ARROW}
            </Link>
          </div>
          <div className="pn-strip">
            {o.topPosts.map((post, i) => (
              <Card key={post.id} className="pn-tile">
                <div className="pn-art" data-tone={(i % 4) + 1}>
                  <div className="pn-art-row">
                    <span className="pn-chip" data-kind="tipo">
                      {post.kind}
                    </span>
                    {i === 0 && (
                      <span className="pn-chip" data-kind="best">
                        Melhor
                      </span>
                    )}
                  </div>
                  <p className="pn-art-title">{post.title}</p>
                </div>
                <div className="pn-tile-foot">
                  <span>{post.date}</span>
                  <strong>{formatCompact(post.reach)}</strong>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
