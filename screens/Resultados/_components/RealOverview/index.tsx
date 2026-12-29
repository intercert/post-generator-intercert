'use client';

import Link from 'next/link';
import CollectBar from '@/components/ui/CollectBar';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import RefusedNote from '@/components/ui/RefusedNote';
import { useAccountData } from '@/hooks/use-account-data';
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
  PN_ONLINE_H3,
  PN_ONLINE_P,
  PN_ONLINE_TEXT,
  PN_POP,
  ROW_2,
  SPAN_4,
  SPAN_8
} from '@/styles/painel';
import Heatmap from '@/components/ui/Heatmap';
import LineChart from '@/components/ui/LineChart';
import Sparkline from '@/components/ui/Sparkline';
import StackBar from '@/components/ui/StackBar';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { ICON_ARROW } from '@/components/ui/NavIcons';
import { longLabel, type MetricBlock, type OverviewResponse } from '@/lib/account-view';
import { formatCompact, formatDelta, formatInt } from '@/lib/format-number';
import { periodSuffix, resultsHref } from '../../view-state';
import AnalystCard from '../AnalystCard';
import type { ActivityKpiProps, KpiCardProps, RealOverviewProps } from './types';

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

function KpiCard({ label, block, days }: KpiCardProps) {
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

/** O resumo do período com os números reais da conta: a frase, os indicadores, o Analista e quando postar. */
export default function RealOverview({ period }: RealOverviewProps) {
  const { state, reload } = useAccountData<OverviewResponse>(`/api/conta/visao-geral?periodo=${period}`);

  if (state.status === 'loading') return <LoadingGrid />;
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={reload} />;

  const o = state.data;
  const a = o.atividade;
  if (!o.conta.conectada) {
    return <NoDataState title="Conecte o Instagram para ver a conta">Depois de conectar, o painel coleta os números da conta todo dia.</NoDataState>;
  }
  if (o.coletadoEm === null && !a?.hasPosts) {
    return (
      <>
        <RefusedNote estado={o.conta.estado} />
        <NoDataState>A primeira coleta traz a lista de posts e os números da conta. Ela roda todo dia sozinha, ou agora, pelo botão abaixo.</NoDataState>
        <CollectBar coletadoEm={null} onDone={reload} />
      </>
    );
  }

  const hasReach = o.reach.total !== null;
  const reach = deltaOf(o.reach);
  const reachCoverage = coverage(o.reach, o.dias);
  const engagement = a ? deltaOf({ deltaPercent: a.interacoes.deltaPercent }) : null;

  return (
    <>
      <RefusedNote estado={o.conta.estado} />
      <span className={PN_NOTE}>
        Comparando com os {o.dias} dias antes ({longLabel(o.anteriorDesde)} a {longLabel(o.anteriorAte)})
        {o.diasProvisorios > 0 ? ` · ${o.diasProvisorios} ${o.diasProvisorios === 1 ? 'dia ainda é provisório' : 'dias ainda são provisórios'}: a Meta pode ajustar os números em até 48 horas` : ''}
      </span>
      <CollectBar coletadoEm={o.coletadoEm} onDone={reload} />

      {o.faltaPermissao && (
        <NoDataState title="Falta uma permissão para mostrar o alcance e o público">
          O token do Instagram não tem a permissão de insights da Meta. Enquanto isso, o painel mostra o que já dá para ler: seguidores, publicações, curtidas e comentários. Gere um token com{' '}
          <code>instagram_manage_insights</code> e <code>pages_read_engagement</code> e cole em <Link href="/instagram">Ajustes &gt; Instagram</Link>; o alcance, as visualizações e o público aparecem na coleta seguinte.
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
            <div className="flex flex-col gap-2">
              {([
                ['Reels', a.publicados.reels, 'pop'],
                ['Feed', a.publicados.feed, 'brand'],
                ['Carrosséis', a.publicados.carrosseis, 'muted']
              ] as const).map(([name, n, color]) => (
                <div key={name}>
                  <div className="flex justify-between text-[0.8125rem]">
                    <span>{name}</span>
                    <strong>{formatInt(n)}</strong>
                  </div>
                  <StackBar parts={[{ value: n, color }]} max={Math.max(a.publicados.total, 1)} />
                </div>
              ))}
            </div>
            {a.interacoes.mediaPorPost !== null && <span className={PN_NOTE}>Cada post rendeu em média {formatInt(a.interacoes.mediaPorPost)} curtidas e comentários.</span>}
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

      <Link href={resultsHref({ view: 'publicacoes', period })} className={`${PN_LINK} self-start`}>
        Ver as publicações{periodSuffix(period)}
        {ICON_ARROW}
      </Link>
    </>
  );
}

/** Um indicador calculado dos posts (curtidas, comentários): "Sem dado" quando a Meta não mandou nenhum. */
function ActivityKpi({ label, total, deltaPercent, note }: ActivityKpiProps) {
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
