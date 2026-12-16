'use client';

import Link from 'next/link';
import { useState } from 'react';
import { HourBars, LineChart, Sparkline } from '@/components/painel/charts';
import { Card, DemoNote, Eyebrow, Hot, InsightChip, NoDataState, Sentence, Underline } from '@/components/painel/ui';
import { ICON_ARROW, ICON_CALENDAR_SMALL } from '@/components/nav-icons';
import { formatCompact } from '@/lib/format-number';
import { MOCK_POSTS, overviewFor, PERIODS, POST_KIND_LABELS, topPostsByReach, type PeriodId } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';

/** Visão geral da conta: a frase do período, o gráfico de alcance, os indicadores e o que mais alcançou. */
export default function OverviewView() {
  const { demo } = useDemoMode();
  const [period, setPeriod] = useState<PeriodId>('30d');

  if (!demo) {
    return (
      <main className="pn-page">
        <NoDataState />
      </main>
    );
  }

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
