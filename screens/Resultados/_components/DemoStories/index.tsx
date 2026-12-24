'use client';

import {
  PN_ART_ROW,
  PN_ART_STORY,
  PN_ART_TITLE,
  PN_CHIP,
  PN_GRID,
  PN_KPI,
  PN_NOTE,
  PN_NUM_MD,
  PN_SECTION_H2,
  PN_SECTION_HEAD,
  PN_STORY,
  PN_STORY_DD,
  PN_STORY_DT,
  PN_STORY_GRID,
  PN_STORY_STAT,
  PN_STORY_STATS,
  SPAN_3
} from '@/styles/painel';
import Retention from '@/components/ui/Retention';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { formatInt } from '@/lib/format-number';
import { MOCK_STORIES, MOCK_TODAY, storiesSummary } from '@/lib/mock/painel';
import { withinPeriod } from '../../view-state';
import type { DemoStoriesProps } from './types';

/** O "agora" dos exemplos: o fim do dia fixo de `lib/mock/painel.ts`. */
const DEMO_NOW = Date.parse(`${MOCK_TODAY}T23:59:59-03:00`);

/** "15/12/2026" (dia de Brasília) em milissegundos. */
const demoAt = (date: string) => Date.parse(`${date.split('/').reverse().join('-')}T12:00:00-03:00`);

/** Stories com os dados de exemplo: resumo e retenção por quadro. */
export default function DemoStories({ period }: DemoStoriesProps) {
  const stories = MOCK_STORIES.filter((st) => withinPeriod(demoAt(st.date), DEMO_NOW, period));
  const s = storiesSummary(stories);

  return (
    <>
      <Sentence>
        Seus <Hot>{s.count} stories</Hot> alcançaram em média <Underline>{formatInt(s.reachAverage)} pessoas</Underline>, e {s.exitRate}% saíram antes do fim.
      </Sentence>

      <section className={PN_GRID} aria-label="Resumo dos stories">
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Stories no período</Eyebrow>
          <p className={PN_NUM_MD}>{s.count}</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Alcance médio</Eyebrow>
          <p className={PN_NUM_MD}>{formatInt(s.reachAverage)}</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Taxa de saída</Eyebrow>
          <p className={PN_NUM_MD}>{s.exitRate}%</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Respostas</Eyebrow>
          <p className={PN_NUM_MD}>{formatInt(s.replies)}</p>
        </Card>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Cada story">
        <div className={PN_SECTION_HEAD}>
          <h2 className={PN_SECTION_H2}>Cada story</h2>
          <span className={PN_NOTE}>Mais respostas: {s.bestTitle}</span>
        </div>
        <div className={PN_STORY_GRID}>
          {stories.map((st) => (
            <Card key={st.id} className={PN_STORY}>
              <div className={PN_ART_STORY} data-tone={st.tone}>
                <div className={PN_ART_ROW}>
                  <span className={PN_CHIP} data-kind="tipo">
                    Story
                  </span>
                  <span className={PN_CHIP} data-kind="origem">
                    {st.date.slice(0, 5)}
                  </span>
                </div>
                <p className={PN_ART_TITLE}>{st.title}</p>
              </div>
              <dl className={PN_STORY_STATS}>
                <div className={PN_STORY_STAT}>
                  <dt className={PN_STORY_DT}>Alcance</dt>
                  <dd className={PN_STORY_DD}>{formatInt(st.reach)}</dd>
                </div>
                <div className={PN_STORY_STAT}>
                  <dt className={PN_STORY_DT}>Saídas</dt>
                  <dd className={PN_STORY_DD}>{formatInt(st.exits)}</dd>
                </div>
                <div className={PN_STORY_STAT}>
                  <dt className={PN_STORY_DT}>Respostas</dt>
                  <dd className={PN_STORY_DD}>{st.replies}</dd>
                </div>
              </dl>
              <div>
                <Eyebrow>Retenção por quadro</Eyebrow>
                <Retention values={st.retention} />
              </div>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}
