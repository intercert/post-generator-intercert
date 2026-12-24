'use client';

import Link from 'next/link';
import {
  PN_BIG,
  PN_CARD_HEAD,
  PN_CARD_TITLE,
  PN_DELTA,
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
  ROW_2,
  SPAN_4,
  SPAN_8
} from '@/styles/painel';
import LineChart from '@/components/ui/LineChart';
import Sparkline from '@/components/ui/Sparkline';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import InsightChip from '@/components/ui/InsightChip';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_ARROW } from '@/components/ui/NavIcons';
import { overviewFor, PERIODS } from '@/lib/mock/painel';
import { periodSuffix, resultsHref } from '../../view-state';
import type { DemoOverviewProps } from './types';

/** O resumo com os dados de exemplo: a frase do período, o gráfico de alcance e os indicadores. */
export default function DemoOverview({ period }: DemoOverviewProps) {
  const o = overviewFor(period);
  const days = PERIODS.find((p) => p.id === period)?.days ?? 30;

  return (
    <>
      <span className={PN_NOTE}>{o.compareText}</span>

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
      </section>

      <Link href={resultsHref({ view: 'publicacoes', period })} className={`${PN_LINK} self-start`}>
        Ver as publicações{periodSuffix(period)}
        {ICON_ARROW}
      </Link>
    </>
  );
}
