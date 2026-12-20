'use client';

import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useState } from 'react';
import CollectBar from '@/components/ui/CollectBar';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import RefusedNote from '@/components/ui/RefusedNote';
import { useAccountData } from '@/hooks/use-account-data';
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
import Heatmap from '@/components/ui/Heatmap';
import HourBars from '@/components/ui/HourBars';
import LineChart from '@/components/ui/LineChart';
import Sparkline from '@/components/ui/Sparkline';
import StackBar from '@/components/ui/StackBar';
import Card from '@/components/ui/Card';
import DemoNote from '@/components/ui/DemoNote';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import InsightChip from '@/components/ui/InsightChip';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_ARROW, ICON_CALENDAR_SMALL } from '@/components/ui/NavIcons';
import { longLabel, type MetricBlock, type OverviewResponse } from '@/lib/account-view';
import { formatCompact, formatDelta, formatInt } from '@/lib/format-number';
import { MOCK_POSTS, overviewFor, PERIODS, POST_KIND_LABELS, topPostsByReach, type PeriodId } from '@/lib/mock/painel';
import { useDemoMode } from '@/hooks/use-demo';
import { followUpOrderHref, variationHref } from '@/lib/publishing/next-post';
import AnalystCard from './AnalystCard';

/** Visão geral da conta: dados de exemplo quando o modo está ligado; senão, os números reais da Meta. */
export default function OverviewView() {
  const { demo } = useDemoMode();
  return demo ? <DemoOverview /> : <RealOverview />;
}

/** A visão geral com os dados de exemplo: a frase do período, o gráfico de alcance, os indicadores e o que mais alcançou. */
function DemoOverview() {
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

// ---------------------------------------------------------------- números reais

const PERIOD_OPTIONS: readonly { id: PeriodId; label: string }[] = [
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: '90d', label: '90 dias' }
];

/** Texto e tom da diferença contra o período anterior; sem comparação possível, diz isso em vez de inventar. */
function deltaOf(block: Pick<MetricBlock, 'deltaPercent'>): { text: string; tone: 'up' | 'down' | undefined } {
  if (block.deltaPercent === null) return { text: 'sem comparação', tone: undefined };
  return { text: `${block.deltaPercent >= 0 ? '↗ ' : '↘ '}${formatDelta(block.deltaPercent)}`, tone: block.deltaPercent >= 0 ? 'up' : 'down' };
}

/** "Sem dado" no lugar do zero que a Meta não mandou. */
function valueOf(total: number | null, compact = false): string {
  if (total === null) return 'Sem dado';
  return compact ? formatCompact(total) : formatInt(total);
}

function coverage(block: MetricBlock, days: number): string | null {
  return block.daysWithData > 0 && block.daysWithData < days ? `${block.daysWithData} de ${days} dias com dado` : null;
}

function KpiCard({ label, block, days }: { label: string; block: MetricBlock; days: number }) {
  const d = deltaOf(block);
  const note = coverage(block, days);
  return (
    <Card className={`${SPAN_4} ${PN_KPI}`}>
      <div className={PN_CARD_HEAD}>
        <Eyebrow>{label}</Eyebrow>
        <span className={PN_DELTA} data-tone={d.tone}>
          {d.text}
        </span>
      </div>
      <div className={PN_KPI_FOOT}>
        <p className={PN_NUM_MD}>{valueOf(block.total)}</p>
        {block.series.length >= 2 && <Sparkline series={block.series} tone={d.tone ?? 'neutral'} />}
      </div>
      {note && <span className={PN_NOTE}>{note}</span>}
    </Card>
  );
}

function RealOverview() {
  const [period, setPeriod] = useState<PeriodId>('30d');
  const { state, reload } = useAccountData<OverviewResponse>(`/api/conta/visao-geral?periodo=${period}`);

  const bar = (
    <section className={PN_BAR} aria-label="Período">
      <div className={PN_BAR_START}>
        <div className={PN_TABS} role="tablist" aria-label="Período de análise">
          {PERIOD_OPTIONS.map((p) => (
            <button key={p.id} type="button" role="tab" className={PN_TAB} aria-selected={p.id === period} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <Link href="/posts" className={PN_GHOST}>
        <kbd className={PN_GHOST_KBD}>G depois P</kbd>
        Ir para Posts
      </Link>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/visao-geral" />
        {bar}
        <LoadingGrid />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/visao-geral" />
        <ErrorState message={state.message} onRetry={reload} />
      </main>
    );
  }

  const o = state.data;
  const a = o.atividade;
  if (!o.conta.conectada) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/visao-geral" />
        <NoDataState title="Conecte o Instagram para ver a conta">Depois de conectar, o painel coleta os números da conta todo dia.</NoDataState>
      </main>
    );
  }
  if (o.coletadoEm === null && !a?.hasPosts) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/visao-geral" />
        <RefusedNote estado={o.conta.estado} />
        <NoDataState>A primeira coleta traz a lista de posts e os números da conta. Ela roda todo dia sozinha, ou agora, pelo botão abaixo.</NoDataState>
        <CollectBar coletadoEm={null} onDone={reload} />
      </main>
    );
  }

  const hasReach = o.reach.total !== null;
  const peakNote = o.online ? `Mais seguidores online às ${o.online.best}` : null;
  const reach = deltaOf(o.reach);
  const reachCoverage = coverage(o.reach, o.dias);
  const engagement = a ? deltaOf({ deltaPercent: a.interacoes.deltaPercent }) : null;

  return (
    <main className={PN_PAGE}>
      <PageHeader href="/visao-geral" />
      <RefusedNote estado={o.conta.estado} />
      {bar}
      <span className={PN_NOTE}>
        Comparando com os {o.dias} dias antes ({longLabel(o.anteriorDesde)} a {longLabel(o.anteriorAte)})
        {o.diasProvisorios > 0 ? ` · ${o.diasProvisorios} ${o.diasProvisorios === 1 ? 'dia ainda é provisório' : 'dias ainda são provisórios'}: a Meta pode ajustar os números em até 48 horas` : ''}
      </span>
      <CollectBar coletadoEm={o.coletadoEm} onDone={reload} />

      {o.faltaPermissao && (
        <NoDataState title="Falta uma permissão para mostrar o alcance e o público">
          O token do Instagram não tem a permissão de insights da Meta. Enquanto isso, o painel mostra o que já dá para ler: seguidores, publicações, curtidas e comentários. Gere um token com{' '}
          <code>instagram_manage_insights</code> e <code>pages_read_engagement</code> e cole na tela <Link href="/instagram">Instagram</Link>; o alcance, as visualizações e o público aparecem na coleta seguinte.
        </NoDataState>
      )}

      <Sentence>
        {a && a.publicados.total > 0 ? (
          <>
            {o.followers.total !== null && (
              <>
                A conta tem <Hot>{formatInt(o.followers.total)} seguidores</Hot> e{' '}
              </>
            )}
            {o.followers.total !== null ? 'publicou' : 'A conta publicou'} <Underline>{formatInt(a.publicados.total)} {a.publicados.total === 1 ? 'post' : 'posts'}</Underline> nos últimos {o.dias} dias
            {a.interacoes.total !== null && <>, que juntaram {formatInt(a.interacoes.total)} curtidas e comentários</>}
            {hasReach && o.reach.deltaPercent !== null && (
              <>
                ; o alcance <Underline>{o.reach.deltaPercent >= 0 ? 'subiu' : 'caiu'} {formatDelta(Math.abs(o.reach.deltaPercent)).replace('+', '')}</Underline>
              </>
            )}
            .
          </>
        ) : o.followers.gained !== null ? (
          <>
            A conta ganhou <Hot>{formatInt(o.followers.gained)} seguidores</Hot> nos últimos {o.dias} dias.
          </>
        ) : (
          <>Veja como a conta andou nos últimos {o.dias} dias.</>
        )}
      </Sentence>

      <section className={PN_GRID} aria-label="Indicadores principais">
        <Card className={`${SPAN_8} ${ROW_2}`} label={hasReach ? 'Alcance por dia' : 'Interações dos posts por dia'}>
          <div className={PN_CARD_HEAD}>
            <div>
              <div className={PN_CARD_TITLE}>
                <Eyebrow>{hasReach ? 'Alcance por dia' : 'Curtidas e comentários dos posts, por dia de publicação'}</Eyebrow>
                {peakNote && hasReach && <InsightChip>{peakNote}</InsightChip>}
              </div>
              <div className={PN_BIG} style={{ marginTop: 8 }}>
                <p className={PN_NUM}>{hasReach ? valueOf(o.reach.total, true) : valueOf(a?.interacoes.total ?? null, true)}</p>
                <span className={PN_DELTA} data-tone={hasReach ? reach.tone : engagement?.tone}>
                  {hasReach ? reach.text : (engagement?.text ?? 'sem comparação')}
                </span>
              </div>
              {hasReach && reachCoverage && <span className={PN_NOTE}>{reachCoverage}</span>}
            </div>
            {hasReach && (
              <div className={PN_LEGEND}>
                <span className={PN_LEGEND_ITEM}>
                  <i className={PN_LEGEND_LINE} /> Atual
                </span>
                <span className={PN_LEGEND_ITEM}>
                  <i className={PN_LEGEND_LINE} data-kind="previous" /> {o.dias} dias antes
                </span>
              </div>
            )}
          </div>
          {hasReach && o.reach.series.length >= 2 ? (
            <LineChart
              id="ov-reach"
              series={o.reach.series}
              previous={o.reach.previousSeries.length >= 2 ? o.reach.previousSeries : undefined}
              labels={o.labels}
              ariaLabel={`Gráfico de alcance diário nos últimos ${o.dias} dias`}
            />
          ) : !hasReach && a && a.interacoes.total !== null ? (
            <LineChart id="ov-engagement" series={a.interacoes.porDia} labels={o.labels} ariaLabel={`Curtidas e comentários dos posts por dia de publicação nos últimos ${o.dias} dias`} />
          ) : (
            <p className={PN_NOTE}>Sem dado suficiente neste período para desenhar o gráfico.</p>
          )}
        </Card>

        <Card className={`${SPAN_4} ${PN_KPI}`}>
          <div className={PN_CARD_HEAD}>
            <Eyebrow>Seguidores</Eyebrow>
            <span className={PN_DELTA} data-tone={o.followers.gained === null ? undefined : 'up'}>
              {o.followers.gained === null ? 'novos: sem dado' : `+${formatInt(o.followers.gained)} no período`}
            </span>
          </div>
          <div className={PN_KPI_FOOT}>
            <p className={PN_NUM_MD}>{valueOf(o.followers.total)}</p>
            {o.followers.series.length >= 2 && <Sparkline series={o.followers.series} tone="neutral" />}
          </div>
        </Card>

        {a && (
          <Card className={`${SPAN_4} ${PN_KPI}`}>
            <div className={PN_CARD_HEAD}>
              <Eyebrow>Publicações</Eyebrow>
              <span className={PN_DELTA} data-tone={deltaOf(a.publicados).tone}>
                {deltaOf(a.publicados).text}
              </span>
            </div>
            <div className={PN_KPI_FOOT}>
              <p className={PN_NUM_MD}>{formatInt(a.publicados.total)}</p>
              {a.publicados.porDia.length >= 2 && <Sparkline series={a.publicados.porDia} tone="neutral" />}
            </div>
            <span className={PN_NOTE}>
              {a.publicados.reels} {a.publicados.reels === 1 ? 'reel' : 'reels'} · {a.publicados.feed} no feed · {a.publicados.carrosseis} {a.publicados.carrosseis === 1 ? 'carrossel' : 'carrosséis'}
            </span>
          </Card>
        )}

        {a && <ActivityKpi label="Curtidas" total={a.curtidas.total} deltaPercent={a.curtidas.deltaPercent} note="nos posts do período" />}
        {a && <ActivityKpi label="Comentários" total={a.comentarios.total} deltaPercent={a.comentarios.deltaPercent} note="nos posts do período" />}
        {hasReach ? (
          <KpiCard label="Interações da conta" block={o.interactions} days={o.dias} />
        ) : (
          <Card className={`${SPAN_4} ${PN_KPI}`}>
            <div className={PN_CARD_HEAD}>
              <Eyebrow>Alcance</Eyebrow>
              <span className={PN_DELTA}>sem dado</span>
            </div>
            <div className={PN_KPI_FOOT}>
              <p className={PN_NUM_MD}>Sem dado</p>
            </div>
            <span className={PN_NOTE}>{o.faltaPermissao ? 'Precisa da permissão de insights.' : 'A Meta não devolveu o alcance neste período.'}</span>
          </Card>
        )}

        <Card className={`${SPAN_8} ${PN_ONLINE}`} label="Quando seus seguidores estão online">
          {o.online ? (
            <>
              <div className={PN_ONLINE_TEXT}>
                <Eyebrow>Quando seus seguidores estão online</Eyebrow>
                <h3 className={PN_ONLINE_H3}>
                  <span className={PN_POP}>{o.online.best}</span> é o melhor horário
                </h3>
                <p className={PN_ONLINE_P}>Média de {o.online.average.toLocaleString('pt-BR')} seguidores ativos nesse intervalo.</p>
              </div>
              <HourBars hours={o.online.hours} ariaLabel="Seguidores online por faixa de 3 horas" />
            </>
          ) : (
            <div className={PN_ONLINE_TEXT}>
              <Eyebrow>Quando seus seguidores estão online</Eyebrow>
              <h3 className={PN_ONLINE_H3}>Sem dado ainda</h3>
              <p className={PN_ONLINE_P}>{o.faltaPermissao ? 'Os horários dos seguidores precisam da permissão de insights.' : 'Os horários chegam com a leitura semanal do público.'}</p>
            </div>
          )}
        </Card>

        {a && (
          <Card className={SPAN_4} label="Formatos publicados no período">
            <Eyebrow>Formatos no período</Eyebrow>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
              {([
                ['Reels', a.publicados.reels, 'pop'],
                ['Feed', a.publicados.feed, 'brand'],
                ['Carrosséis', a.publicados.carrosseis, 'muted']
              ] as const).map(([name, n, color]) => (
                <div key={name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{name}</span>
                    <strong>{formatInt(n)}</strong>
                  </div>
                  <StackBar parts={[{ value: n, color }]} max={Math.max(a.publicados.total, 1)} />
                </div>
              ))}
            </div>
            {a.interacoes.mediaPorPost !== null && <p className={PN_NOTE}>Cada post rendeu em média {formatInt(a.interacoes.mediaPorPost)} curtidas e comentários.</p>}
          </Card>
        )}
      </section>

      <AnalystCard period={period} />

      {a?.horarios && (
        <Card label="Melhor momento para postar">
          <div className={PN_ONLINE_TEXT}>
            <Eyebrow>Melhor momento para postar</Eyebrow>
            {a.horarios.peak && (
              <h3 className={PN_ONLINE_H3}>
                <span className={PN_POP}>
                  {a.horarios.peak.dayName[0].toUpperCase()}
                  {a.horarios.peak.dayName.slice(1)}, a partir das {a.horarios.peak.band}
                </span>{' '}
                rende mais
              </h3>
            )}
            <p className={PN_ONLINE_P}>Média de curtidas e comentários por post, pelo dia e hora em que ele foi publicado, nos últimos 90 dias.</p>
          </div>
          <Heatmap
            rows={a.horarios.rows}
            columns={a.horarios.columns}
            values={a.horarios.values}
            highlightRow={a.horarios.peak?.day}
            highlightColumns={a.horarios.peak ? [a.horarios.peak.band] : undefined}
            ariaLabel="Curtidas e comentários por dia da semana e horário de publicação"
          />
        </Card>
      )}

      {o.avisos.length > 0 && !o.faltaPermissao && (
        <p className={PN_NOTE} role="note">
          {o.avisos[0]}
        </p>
      )}

      {o.topPosts && o.topPosts.length > 0 && (
        <section aria-label="Posts em destaque neste período" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className={PN_SECTION_HEAD}>
            <h2 className={PN_SECTION_H2}>{o.topPosts[0].metric === 'alcance' ? 'O que mais alcançou neste período' : 'O que mais engajou neste período'}</h2>
            <Link href="/posts" className={PN_LINK}>
              Ver todos os posts
              {ICON_ARROW}
            </Link>
          </div>
          <div className={PN_STRIP}>
            {o.topPosts.map((post, i) => (
              <Card key={post.id} className={PN_TILE}>
                <div className={PN_ART} data-tone={(i % 4) + 1}>
                  <div className={PN_ART_ROW}>
                    <span className={PN_CHIP} data-kind="tipo">
                      {post.kind}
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
                  <strong className={PN_TILE_FOOT_STRONG}>
                    {formatCompact(post.value)} <small>{post.metric}</small>
                  </strong>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
                  <Link className={PN_LINK} href={variationHref({ kind: post.kind, date: post.date, legenda: post.title })}>
                    Criar variação
                  </Link>
                  <Link className={PN_LINK} href={followUpOrderHref({ kind: post.kind, date: post.date, legenda: post.title })}>
                    Pedir continuação
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

/** Um indicador calculado dos posts (curtidas, comentários): "Sem dado" quando a Meta não mandou nenhum. */
function ActivityKpi({ label, total, deltaPercent, note }: { label: string; total: number | null; deltaPercent: number | null; note: string }) {
  const d = deltaOf({ deltaPercent });
  return (
    <Card className={`${SPAN_4} ${PN_KPI}`}>
      <div className={PN_CARD_HEAD}>
        <Eyebrow>{label}</Eyebrow>
        <span className={PN_DELTA} data-tone={d.tone}>
          {d.text}
        </span>
      </div>
      <div className={PN_KPI_FOOT}>
        <p className={PN_NUM_MD}>{valueOf(total)}</p>
      </div>
      <span className={PN_NOTE}>{note}</span>
    </Card>
  );
}
