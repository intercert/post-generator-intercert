'use client';

import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useState } from 'react';
import {
  PN_ART,
  PN_ART_ROW,
  PN_ART_TITLE,
  PN_BAR,
  PN_BAR_START,
  PN_BIG,
  PN_CARD_HEAD,
  PN_CARD_TITLE,
  PN_CHIP,
  PN_DELTA,
  PN_GHOST,
  PN_GHOST_KBD,
  PN_GRID,
  PN_KPI,
  PN_KPI_FOOT,
  PN_LEGEND,
  PN_LEGEND_ITEM,
  PN_LEGEND_LINE,
  PN_LINK,
  PN_NOTE,
  PN_NUM,
  PN_NUM_MD,
  PN_ONLINE,
  PN_ONLINE_H3,
  PN_ONLINE_P,
  PN_ONLINE_TEXT,
  PN_PAGE,
  PN_POP,
  PN_SECTION_H2,
  PN_SECTION_HEAD,
  PN_STRIP,
  PN_TAB,
  PN_TABS,
  PN_TILE,
  PN_TILE_FOOT,
  PN_TILE_FOOT_STRONG,
  ROW_2,
  SPAN_4,
  SPAN_8
} from '@/styles/painel';
import HourBars from '@/components/ui/HourBars';
import LineChart from '@/components/ui/LineChart';
import Sparkline from '@/components/ui/Sparkline';
import Card from '@/components/ui/Card';
import DemoNote from '@/components/ui/DemoNote';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import InsightChip from '@/components/ui/InsightChip';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_ARROW, ICON_CALENDAR_SMALL } from '@/components/ui/NavIcons';
import { formatCompact } from '@/lib/format-number';
import { MOCK_POSTS, overviewFor, PERIODS, POST_KIND_LABELS, topPostsByReach, type PeriodId } from '@/lib/mock/painel';

/** A visão geral com os dados de exemplo: a frase do período, o gráfico de alcance, os indicadores e o que mais alcançou. */
export default function DemoOverview() {
  const [period, setPeriod] = useState<PeriodId>('30d');

  const o = overviewFor(period);
  const days = PERIODS.find((p) => p.id === period)?.days ?? 30;
  const top = topPostsByReach(4, MOCK_POSTS);

  return (
    <main className={PN_PAGE}>
      <PageHeader href="/visao-geral" />
      <DemoNote />

      <section className={PN_BAR} aria-label="Período">
        <div className={PN_BAR_START}>
          <div className={PN_TABS} role="tablist" aria-label="Período de análise">
            {PERIODS.map((p) => (
              <button key={p.id} type="button" role="tab" className={PN_TAB} aria-selected={p.id === period} onClick={() => setPeriod(p.id)}>
                {p.label}
              </button>
            ))}
            <button type="button" role="tab" className={PN_TAB} aria-selected={false} disabled title="Escolher datas livres chega com os relatórios" style={{ opacity: 0.55, cursor: 'not-allowed' }}>
              {ICON_CALENDAR_SMALL}
              Escolher datas
            </button>
          </div>
          <span className={PN_NOTE}>{o.compareText}</span>
        </div>
        <Link href="/posts" className={PN_GHOST}>
          <kbd className={PN_GHOST_KBD}>G depois P</kbd>
          Ir para Posts
        </Link>
      </section>

      <Sentence>
        A conta cresceu <Hot>{o.followersGained} seguidores</Hot> nos últimos {days} dias, e os <Underline>{o.topKind} foram o que mais alcançou</Underline>.
      </Sentence>

      <section className={PN_GRID} aria-label="Indicadores principais">
        <Card className={`${SPAN_8} ${ROW_2}`} label="Alcance por dia">
          <div className={PN_CARD_HEAD}>
            <div>
              <div className={PN_CARD_TITLE}>
                <Eyebrow>Alcance por dia</Eyebrow>
                <InsightChip>{o.peak}</InsightChip>
              </div>
              <div className={PN_BIG} style={{ marginTop: 8 }}>
                <p className={PN_NUM}>{o.reach.value}</p>
                <span className={PN_DELTA} data-tone={o.reach.tone}>
                  {o.reach.tone === 'up' ? '↗' : '↘'} {o.reach.delta}
                </span>
              </div>
            </div>
            <div className={PN_LEGEND}>
              <span className={PN_LEGEND_ITEM}>
                <i className={PN_LEGEND_LINE} /> Atual
              </span>
              <span className={PN_LEGEND_ITEM}>
                <i className={PN_LEGEND_LINE} data-kind="previous" /> {days} dias antes
              </span>
            </div>
          </div>
          <LineChart id="ov-reach" series={o.reach.series} previous={o.reach.previous} labels={o.reach.labels} ariaLabel={`Gráfico de alcance diário nos últimos ${days} dias`} />
        </Card>

        {o.kpis.slice(0, 2).map((k) => (
          <Card key={k.id} className={`${SPAN_4} ${PN_KPI}`}>
            <div className={PN_CARD_HEAD}>
              <Eyebrow>{k.label}</Eyebrow>
              <span className={PN_DELTA} data-tone={k.tone === 'neutral' ? 'up' : k.tone}>
                {k.tone === 'up' ? '↗ ' : ''}
                {k.note}
              </span>
            </div>
            <div className={PN_KPI_FOOT}>
              <p className={PN_NUM_MD}>{k.value}</p>
              <Sparkline series={k.series} tone={k.id === 'interacoes' ? 'up' : 'neutral'} />
            </div>
          </Card>
        ))}

        <Card className={`${SPAN_4} ${PN_KPI}`}>
          <div className={PN_CARD_HEAD}>
            <Eyebrow>{o.kpis[2].label}</Eyebrow>
            <span className={PN_DELTA} data-tone={o.kpis[2].tone === 'neutral' ? 'up' : o.kpis[2].tone}>
              {o.kpis[2].tone === 'up' ? '↗ ' : '↘ '}
              {o.kpis[2].note}
            </span>
          </div>
          <div className={PN_KPI_FOOT}>
            <p className={PN_NUM_MD}>{o.kpis[2].value}</p>
            <Sparkline series={o.kpis[2].series} tone={o.kpis[2].tone} />
          </div>
        </Card>

        <Card className={`${SPAN_8} ${PN_ONLINE}`} label="Quando seus seguidores estão online">
          <div className={PN_ONLINE_TEXT}>
            <Eyebrow>Quando seus seguidores estão online</Eyebrow>
            <h3 className={PN_ONLINE_H3}>
              <span className={PN_POP}>{o.online.best}</span>{' '}
              é o melhor horário
            </h3>
            <p className={PN_ONLINE_P}>Média de {o.online.average.toLocaleString('pt-BR')} seguidores ativos nesse intervalo.</p>
          </div>
          <HourBars hours={o.online.hours} ariaLabel="Atividade por horário, das 9h às 23h" />
        </Card>
      </section>

      <section aria-label="O que mais alcançou neste período" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className={PN_SECTION_HEAD}>
          <h2 className={PN_SECTION_H2}>O que mais alcançou neste período</h2>
          <Link href="/posts" className={PN_LINK}>
            Ver todos os posts
            {ICON_ARROW}
          </Link>
        </div>
        <div className={PN_STRIP}>
          {top.map((post, i) => (
            <Card key={post.id} className={PN_TILE}>
              <div className={PN_ART} data-tone={post.tone}>
                <div className={PN_ART_ROW}>
                  <span className={PN_CHIP} data-kind="tipo">
                    {POST_KIND_LABELS[post.kind]}
                  </span>
                  {i === 0 && (
                    <span className={PN_CHIP} data-kind="best">
                      Melhor
                    </span>
                  )}
                </div>
                <p className={PN_ART_TITLE}>{post.title}</p>
              </div>
              <div className={PN_TILE_FOOT}>
                <span>{post.date}</span>
                <strong className={PN_TILE_FOOT_STRONG}>{formatCompact(post.reach)}</strong>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
