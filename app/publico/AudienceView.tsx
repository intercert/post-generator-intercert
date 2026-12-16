'use client';

import { Heatmap, StackBar } from '@/components/painel/charts';
import { Card, DemoNote, Eyebrow, Hot, InsightChip, NoDataState, Sentence, Underline } from '@/components/painel/ui';
import { ICON_GLOBE } from '@/components/nav-icons';
import { formatInt, formatPercent } from '@/lib/format-number';
import { AGE_BANDS, ageSummary, CITIES, HEATMAP, HEATMAP_DAYS, HEATMAP_HOURS, heatmapPeak } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';

const FOLLOWERS = 4612;

/** Quem é o público: idade e gênero, cidades e país, e o mapa de calor de quando ele está online. */
export default function AudienceView() {
  const { demo } = useDemoMode();

  if (!demo) {
    return (
      <main className="pn-page">
        <NoDataState title="Ainda não temos os dados do seu público">
          A Meta só entrega idade, cidade e horários de contas com 100 seguidores ou mais, e a leitura chega com a coleta da conta.
        </NoDataState>
      </main>
    );
  }

  const age = ageSummary();
  const peak = heatmapPeak();
  const topBand = [...AGE_BANDS].sort((a, b) => b.men + b.women - (a.men + a.women))[0];
  const topCity = CITIES[0];

  return (
    <main className="pn-page">
      <DemoNote />

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Eyebrow>
          {formatInt(FOLLOWERS)} seguidores ativos · Brasil (98%)
        </Eyebrow>
        <Sentence>
          Seu público tem entre <Hot>{age.range}</Hot> em {topCity.name.split(',')[0]}, e fica mais ativo <Underline>às quintas entre 19h e 21h</Underline>.
        </Sentence>
      </section>

      <section className="pn-grid">
        <Card className="pn-span-6" label="Idade e gênero">
          <div className="pn-card-head">
            <Eyebrow>Idade e gênero</Eyebrow>
            <div className="pn-key">
              <span>
                <i data-color="brand" /> Homens ({age.menPct}%)
              </span>
              <span>
                <i data-color="pop" /> Mulheres ({age.womenPct}%)
              </span>
            </div>
          </div>
          <div className="pn-age">
            {AGE_BANDS.map((b) => (
              <div key={b.band} className="pn-age-row" data-top={b.band === topBand.band}>
                <span>{b.band}</span>
                <StackBar
                  parts={[
                    { value: b.men, color: 'brand' },
                    { value: b.women, color: 'pop' }
                  ]}
                />
                <span>{b.men + b.women}%</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="pn-span-6" label="Principais cidades e país">
          <div className="pn-card-head">
            <Eyebrow>Principais cidades e país</Eyebrow>
            <InsightChip>
              {ICON_GLOBE}
              Brasil · {formatPercent(98.2)}
            </InsightChip>
          </div>
          <div className="pn-cities">
            {CITIES.map((c, i) => (
              <div key={c.name} className="pn-city" data-muted={i === CITIES.length - 1}>
                <span>{c.name}</span>
                <div className="pn-hbar" data-muted={i === CITIES.length - 1}>
                  <i style={{ width: `${c.share}%` }} />
                </div>
                <span>{formatPercent(c.share)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="" label="Mapa de calor semanal">
          <div className="pn-card-head">
            <div className="pn-card-title">
              <Eyebrow>Mapa de calor semanal · Seguidores online</Eyebrow>
              <InsightChip>Pico: {peak.day === 'Qui' ? 'Quinta' : peak.day} às {peak.hour} (1.420 pessoas)</InsightChip>
            </div>
            <div className="pn-heat-scale" aria-hidden="true">
              Menos
              <i style={{ background: 'var(--surface-variant)' }} />
              <i style={{ background: 'color-mix(in srgb, var(--brand) 40%, var(--surface-variant))' }} />
              <i style={{ background: 'var(--brand)' }} />
              <i style={{ background: 'var(--pop)' }} />
              Mais
            </div>
          </div>
          <Heatmap rows={HEATMAP_DAYS} columns={HEATMAP_HOURS} values={HEATMAP} highlightRow={peak.day} highlightColumns={['19h', '21h']} />
        </Card>
      </section>
    </main>
  );
}
