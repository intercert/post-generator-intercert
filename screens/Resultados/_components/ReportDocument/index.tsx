'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import AnalystSummary from '../AnalystSummary';
import { BTN_PRIMARY, BTN_PRIMARY_SM, BTN_QUIET, BTN_QUIET_SM, PN_BIG, PN_DELTA, PN_EMPTY, PN_EMPTY_ACTIONS, PN_EMPTY_H2, PN_EMPTY_P, PN_LINK, PN_NOTE, PN_NUM, PN_PAGE } from '@/styles/painel';
import LineChart from '@/components/ui/LineChart';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import NoDataState from '@/components/ui/NoDataState';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { bucketSeries, longLabel, shortLabel } from '@/lib/account-view';
import { formatDelta, formatInt } from '@/lib/format-number';
import { collectedLabel } from '@/lib/publishing/media-view';
import { NO_DATA_TEXT, REPORT_TYPE_LABELS, reportQuery, type Report } from '@/lib/reports';
import { downloadReportCsv } from '../../download-csv';
import { resultsHref } from '../../view-state';
import '../../relatorios.css';
import type { FollowersCardProps, MetricCardProps, ReportBodyProps, ReportDocumentProps } from './types';

const NO_DATA = 'Sem dado';

/** Corpo de cada cartão do relatório: título pequeno, texto e listas em coluna. */
const CARD_BODY = 'flex flex-col gap-2.5';
const CARD_H2 = 'font-display text-[1.125rem] font-semibold tracking-[-0.02em]';
const CARD_P = 'text-[0.875rem] leading-[1.5] text-muted';
const LIST = 'grid gap-1.5 text-[0.875rem]';
const LIST_ITEM = 'flex justify-between gap-3';
const LIST_B = 'font-mono font-medium';
const TH = 'border-b border-line px-2 py-1.5 text-right font-medium text-muted first:text-left';
const TD = 'border-b border-line px-2 py-1.5 text-right first:text-left';
/** Duas ou três colunas que viram uma só no celular (e ficam mais juntas na impressão). */
const COLS_3 = 'grid grid-cols-3 gap-4 max-[760px]:grid-cols-[1fr] print:gap-2.5';
const COLS_2 = 'grid grid-cols-2 gap-4 max-[760px]:grid-cols-[1fr] print:gap-2.5';
const KPI_SMALL = 'text-[0.75rem] text-muted';
const num = (n: number | null) => (n === null ? NO_DATA : formatInt(n));

/** A variação e o tom do selo: sem comparação nunca vira queda. */
function deltaOf(percent: number | null): { text: string; tone: 'up' | 'down' | 'neutral' } {
  if (percent === null) return { text: 'Sem comparação', tone: 'neutral' };
  return { text: formatDelta(percent), tone: percent > 0 ? 'up' : percent < 0 ? 'down' : 'neutral' };
}

function MetricCard({ label, metric, days }: MetricCardProps) {
  const delta = deltaOf(metric.variacaoPercent);
  return (
    <Card className="gap-2!" label={label}>
      <Eyebrow>{label}</Eyebrow>
      <div className={PN_BIG}>
        <p className={PN_NUM}>{num(metric.total)}</p>
        <span className={PN_DELTA} data-tone={delta.tone}>
          {delta.text}
        </span>
      </div>
      <small className={KPI_SMALL}>Período anterior: {num(metric.anterior)}</small>
      {metric.total !== null && metric.diasComDado < days && (
        <small className={KPI_SMALL}>
          Com dado em {metric.diasComDado} de {days} dias
        </small>
      )}
    </Card>
  );
}

function FollowersCard({ report }: FollowersCardProps) {
  const f = report.seguidores;
  const delta = deltaOf(f.variacaoPercent);
  return (
    <Card className="gap-2!" label="Seguidores ganhos">
      <Eyebrow>Seguidores ganhos</Eyebrow>
      <div className={PN_BIG}>
        <p className={PN_NUM}>{f.ganhos === null ? NO_DATA : `${f.ganhos > 0 ? '+' : ''}${formatInt(f.ganhos)}`}</p>
        <span className={PN_DELTA} data-tone={delta.tone}>
          {delta.text}
        </span>
      </div>
      <small className={KPI_SMALL}>Período anterior: {num(f.anterior)}</small>
      <small className={KPI_SMALL}>
        {f.fonte === 'total' && 'Do primeiro ao último total de seguidores do período'}
        {f.fonte === 'novos' && 'Soma dos seguidores novos de cada dia'}
        {f.fonte === null && 'A Meta não devolveu seguidores neste período'}
        {f.totalAtual !== null && ` · hoje são ${formatInt(f.totalAtual)}`}
      </small>
    </Card>
  );
}

function axisLabels(report: Report): string[] {
  const last = report.dias.length - 1;
  return [0, 1, 2, 3, 4].map((i) => shortLabel(report.dias[Math.round((i * last) / 4)].dia));
}

function ReportBody({ report }: ReportBodyProps) {
  const { periodo, anterior } = report;
  const series = bucketSeries(report.dias.map((d) => d.alcance), 30);
  const best = report.melhorPost;
  const pubs = report.publicacoes;
  const times = report.melhoresHorarios;

  return (
    <>
      <header>
        <Eyebrow>{REPORT_TYPE_LABELS[report.tipo]}</Eyebrow>
        <h1 className="mb-1.5 font-display text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.03em]">{report.titulo}</h1>
        <p className="text-[0.875rem] text-muted">
          {report.conta.username ? `@${report.conta.username} · ` : ''}
          {longLabel(periodo.inicio)} a {longLabel(periodo.fim)} ({periodo.dias} {periodo.dias === 1 ? 'dia' : 'dias'}) · comparado com {longLabel(anterior.inicio)} a {longLabel(anterior.fim)} · gerado em{' '}
          {collectedLabel(report.geradoEm)}
        </p>
      </header>

      <AnalystSummary inicio={periodo.inicio} fim={periodo.fim} />

      {report.semDados ? (
        <NoDataState title={NO_DATA_TEXT} example={false}>
          {report.conta.conectada
            ? `Não há números coletados nem posts entre ${longLabel(periodo.inicio)} e ${longLabel(periodo.fim)}. Escolha outro período ou confira se a coleta da conta está ligada.`
            : 'A conta do Instagram não está conectada. Conecte a conta para o painel coletar os números.'}
        </NoDataState>
      ) : (
        <>
          <section className={COLS_3} aria-label="Indicadores do período">
            <MetricCard label="Alcance total" metric={report.alcance} days={periodo.dias} />
            <MetricCard label="Interações" metric={report.interacoes} days={periodo.dias} />
            <FollowersCard report={report} />
          </section>

          <Card label="Alcance por dia">
            <div className={CARD_BODY}>
              <Eyebrow>Alcance por dia</Eyebrow>
              {series.length >= 2 ? (
                <LineChart id="rp-reach" series={series} labels={axisLabels(report)} ariaLabel={`Alcance por dia de ${longLabel(periodo.inicio)} a ${longLabel(periodo.fim)}`} />
              ) : (
                <p className={CARD_P}>Há poucos dias com dado de alcance para desenhar o gráfico.</p>
              )}
            </div>
          </Card>

          <section className={COLS_2} aria-label="Posts e horários">
            <Card label="Melhor post">
              <div className={CARD_BODY}>
                <Eyebrow>Melhor post (maior alcance)</Eyebrow>
                {best ? (
                  <>
                    <h2 className={CARD_H2}>{best.titulo}</h2>
                    <p className={CARD_P}>
                      {best.tipo} · {best.data} às {best.hora}
                    </p>
                    <ul className={LIST}>
                      <li className={LIST_ITEM}>
                        Alcance <b className={LIST_B}>{formatInt(best.alcance)}</b>
                      </li>
                      <li className={LIST_ITEM}>
                        Interações <b className={LIST_B}>{num(best.interacoes)}</b>
                      </li>
                    </ul>
                    {best.link && (
                      <a href={best.link} target="_blank" rel="noreferrer" className={PN_LINK}>
                        Abrir no Instagram
                      </a>
                    )}
                  </>
                ) : (
                  <p className={CARD_P}>{pubs && pubs.total > 0 ? 'Os posts deste período ainda não têm número de alcance coletado.' : 'Nenhum post publicado neste período.'}</p>
                )}
              </div>
            </Card>

            <Card label="Publicações">
              <div className={CARD_BODY}>
                <Eyebrow>Publicações por tipo</Eyebrow>
                {pubs ? (
                  <>
                    <ul className={LIST}>
                      {pubs.porTipo.map((t) => (
                        <li key={t.tipo} className={LIST_ITEM}>
                          {t.rotulo} <b className={LIST_B}>{t.quantidade}</b>
                        </li>
                      ))}
                      <li className={LIST_ITEM}>
                        Total <b className={LIST_B}>{pubs.total}</b>
                      </li>
                    </ul>
                    <p className={CARD_P}>Período anterior: {pubs.anterior === null ? NO_DATA.toLowerCase() : `${pubs.anterior} ${pubs.anterior === 1 ? 'publicação' : 'publicações'}`}</p>
                  </>
                ) : (
                  <p className={CARD_P}>O painel ainda não guardou os posts desta conta.</p>
                )}
              </div>
            </Card>
          </section>

          <Card label="Melhores horários">
            <div className={CARD_BODY}>
              <Eyebrow>Melhores horários para publicar</Eyebrow>
              {times ? (
                <>
                  <h2 className={CARD_H2}>{times.faixa}</h2>
                  <p className={CARD_P}>
                    Média de {formatInt(times.mediaOnline)} seguidores online nessas duas horas
                    {times.pico ? `; o pico da semana é ${times.pico}` : ''}. Leitura do público de {collectedLabel(times.lidoEm)}, a mais recente (não é só do período).
                  </p>
                </>
              ) : (
                <p className={CARD_P}>Sem leitura de seguidores online ainda. A Meta só entrega horários de contas com 100 seguidores ou mais, e a leitura é semanal.</p>
              )}
            </div>
          </Card>

          {periodo.dias <= 31 && (
            <Card label="Dia a dia">
              <div className={CARD_BODY}>
                <Eyebrow>Dia a dia</Eyebrow>
                <table className="w-full border-collapse font-mono text-[0.8125rem]">
                  <thead>
                    <tr>
                      <th scope="col" className={TH}>
                        Dia
                      </th>
                      <th scope="col" className={TH}>
                        Alcance
                      </th>
                      <th scope="col" className={TH}>
                        Interações
                      </th>
                      <th scope="col" className={TH}>
                        Seguidores novos
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.dias.map((d) => (
                      <tr key={d.dia} className="print:break-inside-avoid">
                        <td className={`${TD} text-ink`}>{longLabel(d.dia)}</td>
                        {[d.alcance, d.interacoes, d.seguidoresNovos].map((v, i) => (
                          <td key={i} className={`${TD} ${v === null ? 'text-muted' : 'text-ink'}`}>
                            {v === null ? 'sem dado' : formatInt(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {report.avisos.length > 0 && (
        <Card label="Avisos">
          <div className={CARD_BODY}>
            <Eyebrow>Avisos</Eyebrow>
            <ul className="grid gap-1.5 pl-5 text-[0.8125rem] text-muted">
              {report.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </Card>
      )}
      {report.diasProvisorios > 0 && <p className={PN_NOTE}>{report.diasProvisorios} dias deste período ainda são provisórios: a Meta pode ajustar os números em até 48 horas.</p>}
    </>
  );
}

/** A página do relatório: carrega o relatório calculado, e deixa imprimir, salvar em PDF ou baixar o CSV. */
export default function ReportDocument({ tipo }: ReportDocumentProps) {
  const query = useSearchParams();
  const inicio = query.get('inicio') ?? '';
  const fim = query.get('fim') ?? '';
  const { state, reload } = useAccountData<Report>(`/api/relatorios?${reportQuery(tipo, inicio, fim)}`);
  const [csvError, setCsvError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onCsv() {
    setBusy(true);
    setCsvError('');
    try {
      await downloadReportCsv(tipo, inicio, fim);
    } catch (error) {
      setCsvError(error instanceof Error ? error.message : 'Não foi possível gerar o CSV.');
    } finally {
      setBusy(false);
    }
  }

  const ready = state.status === 'ok';

  return (
    <main className={`${PN_PAGE} rp-doc`}>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden!">
        <Link href={resultsHref({ exporting: true })} className={PN_LINK}>
          ← Voltar para Resultados
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BTN_QUIET_SM} onClick={onCsv} disabled={!ready || busy}>
            {busy ? 'Gerando…' : 'Baixar CSV'}
          </button>
          <button type="button" className={BTN_PRIMARY_SM} onClick={() => window.print()} disabled={!ready}>
            Imprimir / salvar em PDF
          </button>
        </div>
      </div>
      {csvError && (
        <p className="text-[0.8125rem] text-danger" role="alert">
          {csvError}
        </p>
      )}

      {state.status === 'loading' && (
        <section className={COLS_3} aria-busy="true" aria-label="Carregando o relatório">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </section>
      )}
      {state.status === 'error' && (
        <div className={PN_EMPTY} role="alert">
          <h2 className={PN_EMPTY_H2}>Não foi possível montar o relatório</h2>
          <p className={PN_EMPTY_P}>{state.message}</p>
          <div className={`${PN_EMPTY_ACTIONS} print:hidden!`}>
            <button type="button" className={BTN_PRIMARY} onClick={reload}>
              Tentar de novo
            </button>
            <Link className={BTN_QUIET} href={resultsHref({ exporting: true })}>
              Voltar para Resultados
            </Link>
          </div>
        </div>
      )}
      {state.status === 'ok' && <ReportBody report={state.data} />}
    </main>
  );
}
