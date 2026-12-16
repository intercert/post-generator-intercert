'use client';

import { Retention } from '@/components/painel/charts';
import { Card, DemoNote, Eyebrow, Hot, Sentence, Underline } from '@/components/painel/ui';
import { formatInt } from '@/lib/format-number';
import { MOCK_STORIES, storiesSummary } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';
import RealStories from './RealStories';

/** Stories dos últimos 30 dias. Ligado, o exemplo (resumo e retenção por quadro); desligado, os stories reais. */
export default function StoriesView() {
  const { demo } = useDemoMode();

  // Desligado: os stories reais da conta (coletados pelo job de 3 em 3 horas)
  if (!demo) return <RealStories />;

  const s = storiesSummary();

  return (
    <main className="pn-page">
      <DemoNote />

      <Sentence>
        Seus <Hot>{s.count} stories</Hot> alcançaram em média <Underline>{formatInt(s.reachAverage)} pessoas</Underline>, e {s.exitRate}% saíram antes do fim.
      </Sentence>

      <section className="pn-grid" aria-label="Resumo dos stories">
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Stories no período</Eyebrow>
          <p className="pn-num pn-num-md">{s.count}</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Alcance médio</Eyebrow>
          <p className="pn-num pn-num-md">{formatInt(s.reachAverage)}</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Taxa de saída</Eyebrow>
          <p className="pn-num pn-num-md">{s.exitRate}%</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Respostas</Eyebrow>
          <p className="pn-num pn-num-md">{formatInt(s.replies)}</p>
        </Card>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Cada story">
        <div className="pn-section-head">
          <h2>Cada story</h2>
          <span className="pn-note">Mais respostas: {s.bestTitle}</span>
        </div>
        <div className="pn-story-grid">
          {MOCK_STORIES.map((st) => (
            <Card key={st.id} className="pn-story">
              <div className="pn-art" data-tone={st.tone}>
                <div className="pn-art-row">
                  <span className="pn-chip" data-kind="tipo">
                    Story
                  </span>
                  <span className="pn-chip" data-kind="origem">
                    {st.date.slice(0, 5)}
                  </span>
                </div>
                <p className="pn-art-title">{st.title}</p>
              </div>
              <dl className="pn-story-stats">
                <div>
                  <dt>Alcance</dt>
                  <dd>{formatInt(st.reach)}</dd>
                </div>
                <div>
                  <dt>Saídas</dt>
                  <dd>{formatInt(st.exits)}</dd>
                </div>
                <div>
                  <dt>Respostas</dt>
                  <dd>{st.replies}</dd>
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
    </main>
  );
}
