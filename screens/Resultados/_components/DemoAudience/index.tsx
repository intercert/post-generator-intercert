'use client';

import { CARD_HEAD } from '@/styles/conta';
import { PN_ONLINE_H3, PN_ONLINE_P, PN_ONLINE_TEXT, PN_POP } from '@/styles/painel';
import Heatmap from '@/components/ui/Heatmap';
import StackBar from '@/components/ui/StackBar';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import HourBars from '@/components/ui/HourBars';
import InsightChip from '@/components/ui/InsightChip';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_GLOBE } from '@/components/ui/NavIcons';
import { formatInt, formatPercent } from '@/lib/format-number';
import { AGE_BANDS, ageSummary, CITIES, HEATMAP, HEATMAP_DAYS, HEATMAP_HOURS, heatmapPeak, overviewFor } from '@/lib/mock/painel';
import { HALF, FULL, CARD_TITLE, AGE_ROW, AGE_FIRST, AGE_LAST, CITY_ROW, CITY_SHARE, HBAR, HBAR_FILL } from '../../audience-ui';
import GenderKey from '../GenderKey';
import HeatScale from '../HeatScale';

const FOLLOWERS = 4612;

/** O público com os dados de exemplo: idade e gênero, cidades e país, e o mapa de calor de quando ele está online. */
export default function DemoAudience() {
  const age = ageSummary();
  const peak = heatmapPeak();
  const { online } = overviewFor('30d');
  const topBand = [...AGE_BANDS].sort((a, b) => b.men + b.women - (a.men + a.women))[0];
  const topCity = CITIES[0];

  return (
    <>
      <section className="flex flex-col gap-3">
        <Eyebrow>{formatInt(FOLLOWERS)} seguidores ativos</Eyebrow>
        <Sentence>
          Seu público tem entre <Hot>{age.range}</Hot> em {topCity.name.split(',')[0]}, e fica mais ativo <Underline>às quintas entre 19h e 21h</Underline>.
        </Sentence>
      </section>

      <section className="grid grid-cols-12 items-stretch gap-4">
        <Card className={HALF} label="Idade e gênero">
          <div className={CARD_HEAD}>
            <Eyebrow>Idade e gênero</Eyebrow>
            <GenderKey menPct={age.menPct} womenPct={age.womenPct} />
          </div>
          <div className="flex flex-col gap-3">
            {AGE_BANDS.map((b) => (
              <div key={b.band} className={AGE_ROW} data-top={b.band === topBand.band}>
                <span className={AGE_FIRST}>{b.band}</span>
                <StackBar
                  parts={[
                    { value: b.men, color: 'brand' },
                    { value: b.women, color: 'pop' }
                  ]}
                />
                <span className={AGE_LAST}>{b.men + b.women}%</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className={HALF} label="Principais cidades e país">
          <div className={CARD_HEAD}>
            <Eyebrow>Principais cidades e país</Eyebrow>
            <InsightChip>
              {ICON_GLOBE}
              Brasil · {formatPercent(98.2)}
            </InsightChip>
          </div>
          <div className="flex flex-col gap-3.5">
            {CITIES.map((c, i) => (
              <div key={c.name} className={CITY_ROW} data-muted={i === CITIES.length - 1}>
                <span>{c.name}</span>
                <div className={HBAR} data-muted={i === CITIES.length - 1}>
                  <i className={HBAR_FILL} style={{ width: `${c.share}%` }} />
                </div>
                <span className={CITY_SHARE}>{formatPercent(c.share)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className={FULL} label="Quando seus seguidores estão online">
          <div className={CARD_HEAD}>
            <div className={CARD_TITLE}>
              <Eyebrow>Mapa de calor semanal · Seguidores online</Eyebrow>
              <InsightChip>Pico: {peak.day === 'Qui' ? 'Quinta' : peak.day} às {peak.hour} (1.420 pessoas)</InsightChip>
            </div>
            <HeatScale />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className={PN_ONLINE_TEXT}>
              <h3 className={PN_ONLINE_H3}>
                <span className={PN_POP}>{online.best}</span> é o melhor horário
              </h3>
              <p className={PN_ONLINE_P}>Média de {online.average.toLocaleString('pt-BR')} seguidores ativos nesse intervalo.</p>
            </div>
            <HourBars hours={online.hours} ariaLabel="Atividade por horário, das 9h às 23h" />
          </div>
          <Heatmap rows={HEATMAP_DAYS} columns={HEATMAP_HOURS} values={HEATMAP} highlightRow={peak.day} highlightColumns={['19h', '21h']} />
        </Card>
      </section>
    </>
  );
}
