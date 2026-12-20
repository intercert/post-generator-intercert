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
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import InsightChip from '@/components/ui/InsightChip';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_GLOBE } from '@/components/ui/NavIcons';
import type { AudienceResponse } from '@/lib/account-view';
import { formatInt, formatPercent } from '@/lib/format-number';
import { HALF, FULL, CARD_TITLE, AGE_ROW, AGE_FIRST, AGE_LAST, CITY_ROW, CITY_SHARE, HBAR, HBAR_FILL } from '../../ui';
import GenderKey from '../GenderKey';
import HeatScale from '../HeatScale';

export default function RealAudience() {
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
