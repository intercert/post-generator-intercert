'use client';

import PageHeader from '@/components/ui/PageHeader';
import { CARD_HEAD, NOTE, PAGE } from '@/styles/conta';
import CollectBar from '@/components/ui/CollectBar';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import RefusedNote from '@/components/ui/RefusedNote';
import { useAccountData } from '@/hooks/use-account-data';
import Heatmap from '@/components/ui/Heatmap';
import StackBar from '@/components/ui/StackBar';
import Card from '@/components/ui/Card';
import DemoNote from '@/components/ui/DemoNote';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import InsightChip from '@/components/ui/InsightChip';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_GLOBE } from '@/components/ui/NavIcons';
import type { AudienceResponse } from '@/lib/account-view';
import { formatInt, formatPercent } from '@/lib/format-number';
import { AGE_BANDS, ageSummary, CITIES, HEATMAP, HEATMAP_DAYS, HEATMAP_HOURS, heatmapPeak } from '@/lib/mock/painel';
import { useDemoMode } from '@/hooks/use-demo';

const FOLLOWERS = 4612;

// Cartão da grade de 12 colunas: ocupa a linha toda e, a partir de 1000px, 6 colunas (ou a linha toda, sem a metade).
const HALF = 'col-span-12 min-[1000px]:col-span-6';
const FULL = 'col-span-12';
const CARD_TITLE = 'flex flex-wrap items-center gap-x-3 gap-y-2';

// Linhas das barras: idade e cidade.
const AGE_ROW =
  'group grid grid-cols-[52px_minmax(0,1fr)_48px] items-center gap-3 font-mono text-[0.75rem]';
const AGE_FIRST = 'text-muted group-data-[top=true]:text-ink';
const AGE_LAST = 'text-right tabular-nums group-data-[top=true]:text-ok';
const CITY_ROW =
  'grid grid-cols-[minmax(96px,160px)_minmax(0,1fr)_56px] items-center gap-3 text-[0.875rem] data-[muted=true]:text-muted';
const CITY_SHARE = 'text-right font-mono tabular-nums';
const HBAR = 'group/bar h-2 overflow-hidden rounded-full bg-surface-variant';
const HBAR_FILL = 'block h-full rounded-full bg-brand group-data-[muted=true]/bar:bg-line-strong';
const KEY_DOT = 'inline-block h-2 w-2 rounded-full';
const HEAT_CELL = 'inline-block h-4 w-4 rounded-[6px]';

/** Legenda de cores de homens e mulheres. */
function GenderKey({ menPct, womenPct }: { menPct: number; womenPct: number }) {
  return (
    <div className="flex flex-wrap gap-4 text-muted text-[0.75rem]">
      <span className="inline-flex items-center gap-1.5">
        <i className={`${KEY_DOT} bg-brand`} data-color="brand" /> Homens ({menPct}%)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={`${KEY_DOT} bg-(--pop-fill)`} data-color="pop" /> Mulheres ({womenPct}%)
      </span>
    </div>
  );
}

/** Escala de cores do mapa de calor. */
function HeatScale() {
  return (
    <div className="flex items-center gap-2 text-muted font-mono text-[0.75rem]" aria-hidden="true">
      Menos
      <i className={HEAT_CELL} style={{ background: 'var(--surface-variant)' }} />
      <i className={HEAT_CELL} style={{ background: 'color-mix(in srgb, var(--brand) 40%, var(--surface-variant))' }} />
      <i className={HEAT_CELL} style={{ background: 'var(--brand)' }} />
      <i className={HEAT_CELL} style={{ background: 'var(--pop-fill)' }} />
      Mais
    </div>
  );
}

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
    <main className={PAGE}>
      <PageHeader href="/publico" />
      <DemoNote />

      <section className="flex flex-col gap-3">
        <Eyebrow>
          {formatInt(FOLLOWERS)} seguidores ativos · Brasil (98%)
        </Eyebrow>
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

        <Card className={FULL} label="Mapa de calor semanal">
          <div className={CARD_HEAD}>
            <div className={CARD_TITLE}>
              <Eyebrow>Mapa de calor semanal · Seguidores online</Eyebrow>
              <InsightChip>Pico: {peak.day === 'Qui' ? 'Quinta' : peak.day} às {peak.hour} (1.420 pessoas)</InsightChip>
            </div>
            <HeatScale />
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
      <main className={PAGE}>
        <PageHeader href="/publico" />
        <LoadingGrid />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PAGE}>
        <PageHeader href="/publico" />
        <ErrorState message={state.message} onRetry={reload} />
      </main>
    );
  }

  const a = state.data;
  if (!a.conta.conectada) {
    return (
      <main className={PAGE}>
        <PageHeader href="/publico" />
        <NoDataState title="Conecte o Instagram para ver o público">Depois de conectar, o painel lê o público da conta toda semana.</NoDataState>
      </main>
    );
  }
  if (a.coletadoEm === null) {
    return (
      <main className={PAGE}>
        <PageHeader href="/publico" />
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
    <main className={PAGE}>
      <PageHeader href="/publico" />
      <RefusedNote estado={a.conta.estado} />
      <CollectBar coletadoEm={a.coletadoEm} onDone={reload} />

      <section className="flex flex-col gap-3">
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
          <p key={aviso} className={NOTE} role="note">
            {aviso}
          </p>
        ))}
      </section>

      <section className="grid grid-cols-12 items-stretch gap-4">
        <Card className={HALF} label="Idade e gênero">
          <div className={CARD_HEAD}>
            <Eyebrow>Idade e gênero</Eyebrow>
            {a.genero && (
              <GenderKey menPct={a.genero.menPct} womenPct={a.genero.womenPct} />
            )}
          </div>
          {a.faixas ? (
            <div className="flex flex-col gap-3">
              {a.faixas.map((b) => (
                <div key={b.band} className={AGE_ROW} data-top={b.band === topBand?.band}>
                  <span className={AGE_FIRST}>{b.band}</span>
                  <StackBar
                    parts={[
                      { value: b.men, color: 'brand' },
                      { value: b.women, color: 'pop' }
                    ]}
                  />
                  <span className={AGE_LAST}>{formatPercent(b.total)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className={NOTE}>Sem dado de idade e gênero.</p>
          )}
        </Card>

        <Card className={HALF} label="Principais cidades e país">
          <div className={CARD_HEAD}>
            <Eyebrow>Principais cidades e país</Eyebrow>
            {topCountry && (
              <InsightChip>
                {ICON_GLOBE}
                {topCountry.name} · {formatPercent(topCountry.share)}
              </InsightChip>
            )}
          </div>
          {a.cidades ? (
            <div className="flex flex-col gap-3.5">
              {a.cidades.map((c, i) => (
                <div key={c.name} className={CITY_ROW} data-muted={i === a.cidades!.length - 1 && a.cidades!.length > 1}>
                  <span>{c.name}</span>
                  <div className={HBAR} data-muted={i === a.cidades!.length - 1 && a.cidades!.length > 1}>
                    <i className={HBAR_FILL} style={{ width: `${c.share}%` }} />
                  </div>
                  <span className={CITY_SHARE}>{formatPercent(c.share)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className={NOTE}>Sem dado de cidades.</p>
          )}
        </Card>

        <Card className={FULL} label="Mapa de calor semanal">
          <div className={CARD_HEAD}>
            <div className={CARD_TITLE}>
              <Eyebrow>Mapa de calor semanal · Seguidores online</Eyebrow>
              {a.mapa?.peak && (
                <InsightChip>
                  Pico: {a.mapa.peak.dayName} às {a.mapa.peak.band} ({formatInt(a.mapa.peak.people)} pessoas)
                </InsightChip>
              )}
            </div>
            <HeatScale />
          </div>
          {a.mapa ? (
            <Heatmap rows={a.mapa.rows} columns={a.mapa.columns} values={a.mapa.values} highlightRow={a.mapa.peak?.day} highlightColumns={a.mapa.peak ? [a.mapa.peak.band] : undefined} />
          ) : (
            <p className={NOTE}>Sem dado dos horários em que os seguidores estão online.</p>
          )}
        </Card>
      </section>
    </main>
  );
}
