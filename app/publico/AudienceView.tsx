'use client';

import CollectBar from '@/app/_conta/CollectBar';
import { ErrorState, LoadingGrid, RefusedNote } from '@/app/_conta/AccountStates';
import { useAccountData } from '@/app/_conta/use-account-data';
import { Heatmap, StackBar } from '@/components/painel/charts';
import { Card, DemoNote, Eyebrow, Hot, InsightChip, NoDataState, Sentence, Underline } from '@/components/painel/ui';
import { ICON_GLOBE } from '@/components/nav-icons';
import type { AudienceResponse } from '@/lib/account-view';
import { formatInt, formatPercent } from '@/lib/format-number';
import { AGE_BANDS, ageSummary, CITIES, HEATMAP, HEATMAP_DAYS, HEATMAP_HOURS, heatmapPeak } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';

const FOLLOWERS = 4612;

/** Quem é o público: dados de exemplo quando o modo está ligado; senão, a leitura real da Meta. */
export default function AudienceView() {
  const { demo } = useDemoMode();
  return demo ? <DemoAudience /> : <RealAudience />;
}

/** O público com os dados de exemplo: idade e gênero, cidades e país, e o mapa de calor de quando ele está online. */
function DemoAudience() {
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
              <i style={{ background: 'var(--pop-fill)' }} />
              Mais
            </div>
          </div>
          <Heatmap rows={HEATMAP_DAYS} columns={HEATMAP_HOURS} values={HEATMAP} highlightRow={peak.day} highlightColumns={['19h', '21h']} />
        </Card>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------- números reais

function RealAudience() {
  const { state, reload } = useAccountData<AudienceResponse>('/api/conta/publico');

  if (state.status === 'loading') {
    return (
      <main className="pn-page">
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

  const a = state.data;
  if (!a.conta.conectada) {
    return (
      <main className="pn-page">
        <NoDataState title="Conecte o Instagram para ver o público">Depois de conectar, o painel lê o público da conta toda semana.</NoDataState>
      </main>
    );
  }
  if (a.coletadoEm === null) {
    return (
      <main className="pn-page">
        <RefusedNote estado={a.conta.estado} />
        <NoDataState title="Ainda não temos os dados do seu público">
          A Meta só entrega idade, cidade e horários de contas com 100 seguidores ou mais, e a leitura chega com a coleta da conta (toda semana, ou agora pelo botão abaixo).
        </NoDataState>
        <CollectBar coletadoEm={null} onDone={reload} />
      </main>
    );
  }

  const topCity = a.cidades?.[0];
  const topCountry = a.paises?.[0];
  const topBand = a.faixas ? [...a.faixas].sort((x, y) => y.total - x.total)[0] : null;
  const hasAnything = a.faixas || a.cidades || a.paises || a.mapa;

  return (
    <main className="pn-page">
      <RefusedNote estado={a.conta.estado} />
      <CollectBar coletadoEm={a.coletadoEm} onDone={reload} />

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Eyebrow>
          {a.seguidores !== null ? `${formatInt(a.seguidores)} seguidores` : 'Seguidores: sem dado'}
          {topCountry ? ` · ${topCountry.name} (${formatPercent(topCountry.share)})` : ''}
        </Eyebrow>
        {hasAnything ? (
          <Sentence>
            {a.faixaPrincipal ? (
              <>
                Seu público tem entre <Hot>{a.faixaPrincipal}</Hot>
                {topCity ? <> em {topCity.name.split(',')[0]}</> : null}
              </>
            ) : (
              <>Veja quem é o seu público</>
            )}
            {a.picoTexto ? (
              <>
                , e fica mais ativo <Underline>{a.picoTexto}</Underline>
              </>
            ) : null}
            .
          </Sentence>
        ) : (
          <Sentence>A Meta não devolveu o público desta vez.</Sentence>
        )}
        {a.avisos.map((aviso) => (
          <p key={aviso} className="pn-note" role="note">
            {aviso}
          </p>
        ))}
      </section>

      <section className="pn-grid">
        <Card className="pn-span-6" label="Idade e gênero">
          <div className="pn-card-head">
            <Eyebrow>Idade e gênero</Eyebrow>
            {a.genero && (
              <div className="pn-key">
                <span>
                  <i data-color="brand" /> Homens ({a.genero.menPct}%)
                </span>
                <span>
                  <i data-color="pop" /> Mulheres ({a.genero.womenPct}%)
                </span>
              </div>
            )}
          </div>
          {a.faixas ? (
            <div className="pn-age">
              {a.faixas.map((b) => (
                <div key={b.band} className="pn-age-row" data-top={b.band === topBand?.band}>
                  <span>{b.band}</span>
                  <StackBar
                    parts={[
                      { value: b.men, color: 'brand' },
                      { value: b.women, color: 'pop' }
                    ]}
                  />
                  <span>{formatPercent(b.total)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="pn-note">Sem dado de idade e gênero.</p>
          )}
        </Card>

        <Card className="pn-span-6" label="Principais cidades e país">
          <div className="pn-card-head">
            <Eyebrow>Principais cidades e país</Eyebrow>
            {topCountry && (
              <InsightChip>
                {ICON_GLOBE}
                {topCountry.name} · {formatPercent(topCountry.share)}
              </InsightChip>
            )}
          </div>
          {a.cidades ? (
            <div className="pn-cities">
              {a.cidades.map((c, i) => (
                <div key={c.name} className="pn-city" data-muted={i === a.cidades!.length - 1 && a.cidades!.length > 1}>
                  <span>{c.name}</span>
                  <div className="pn-hbar" data-muted={i === a.cidades!.length - 1 && a.cidades!.length > 1}>
                    <i style={{ width: `${c.share}%` }} />
                  </div>
                  <span>{formatPercent(c.share)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="pn-note">Sem dado de cidades.</p>
          )}
        </Card>

        <Card className="" label="Mapa de calor semanal">
          <div className="pn-card-head">
            <div className="pn-card-title">
              <Eyebrow>Mapa de calor semanal · Seguidores online</Eyebrow>
              {a.mapa?.peak && (
                <InsightChip>
                  Pico: {a.mapa.peak.dayName} às {a.mapa.peak.band} ({formatInt(a.mapa.peak.people)} pessoas)
                </InsightChip>
              )}
            </div>
            <div className="pn-heat-scale" aria-hidden="true">
              Menos
              <i style={{ background: 'var(--surface-variant)' }} />
              <i style={{ background: 'color-mix(in srgb, var(--brand) 40%, var(--surface-variant))' }} />
              <i style={{ background: 'var(--brand)' }} />
              <i style={{ background: 'var(--pop-fill)' }} />
              Mais
            </div>
          </div>
          {a.mapa ? (
            <Heatmap rows={a.mapa.rows} columns={a.mapa.columns} values={a.mapa.values} highlightRow={a.mapa.peak?.day} highlightColumns={a.mapa.peak ? [a.mapa.peak.band] : undefined} />
          ) : (
            <p className="pn-note">Sem dado dos horários em que os seguidores estão online.</p>
          )}
        </Card>
      </section>
    </main>
  );
}
