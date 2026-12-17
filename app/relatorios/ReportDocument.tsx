'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import AnalystSummary from '@/app/visao-geral/AnalystSummary';
import { LineChart } from '@/components/painel/charts';
import { Card, Eyebrow, NoDataState, SkeletonCard } from '@/components/painel/ui';
import { bucketSeries, longLabel, shortLabel } from '@/lib/account-view';
import { formatDelta, formatInt } from '@/lib/format-number';
import { collectedLabel } from '@/lib/publishing/media-view';
import { NO_DATA_TEXT, REPORT_TYPE_LABELS, reportQuery, type Report, type ReportMetric, type ReportType } from '@/lib/reports';
import { downloadReportCsv } from './download-csv';
import './relatorios.css';

const NO_DATA = 'Sem dado';
const num = (n: number | null) => (n === null ? NO_DATA : formatInt(n));

/** A variação e o tom do selo: sem comparação nunca vira queda. */
function deltaOf(percent: number | null): { text: string; tone: 'up' | 'down' | 'neutral' } {
  if (percent === null) return { text: 'Sem comparação', tone: 'neutral' };
  return { text: formatDelta(percent), tone: percent > 0 ? 'up' : percent < 0 ? 'down' : 'neutral' };
}

function MetricCard({ label, metric, days }: { label: string; metric: ReportMetric; days: number }) {
  const delta = deltaOf(metric.variacaoPercent);
  return (
    <Card className="rp-kpi" label={label}>
      <Eyebrow>{label}</Eyebrow>
      <div className="pn-big">
        <p className="pn-num">{num(metric.total)}</p>
        <span className="pn-delta" data-tone={delta.tone}>
          {delta.text}
        </span>
      </div>
      <small>Período anterior: {num(metric.anterior)}</small>
      {metric.total !== null && metric.diasComDado < days && (
        <small>
          Com dado em {metric.diasComDado} de {days} dias
        </small>
      )}
    </Card>
  );
}

function FollowersCard({ report }: { report: Report }) {
  const f = report.seguidores;
  const delta = deltaOf(f.variacaoPercent);
  return (
    <Card className="rp-kpi" label="Seguidores ganhos">
      <Eyebrow>Seguidores ganhos</Eyebrow>
      <div className="pn-big">
        <p className="pn-num">{f.ganhos === null ? NO_DATA : `${f.ganhos > 0 ? '+' : ''}${formatInt(f.ganhos)}`}</p>
        <span className="pn-delta" data-tone={delta.tone}>
          {delta.text}
        </span>
      </div>
      <small>Período anterior: {num(f.anterior)}</small>
      <small>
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

function ReportBody({ report }: { report: Report }) {
  const { periodo, anterior } = report;
  const series = bucketSeries(report.dias.map((d) => d.alcance), 30);
  const best = report.melhorPost;
  const pubs = report.publicacoes;
  const times = report.melhoresHorarios;

  return (
    <>
      <header className="rp-head">
        <Eyebrow>{REPORT_TYPE_LABELS[report.tipo]}</Eyebrow>
        <h1>{report.titulo}</h1>
        <p>
          {report.conta.username ? `@${report.conta.username} · ` : ''}
          {longLabel(periodo.inicio)} a {longLabel(periodo.fim)} ({periodo.dias} {periodo.dias === 1 ? 'dia' : 'dias'}) · comparado com {longLabel(anterior.inicio)} a {longLabel(anterior.fim)} · gerado em{' '}
          {collectedLabel(report.geradoEm)}
        </p>
      </header>

      <AnalystSummary inicio={periodo.inicio} fim={periodo.fim} />

      {report.semDados ? (
        <NoDataState title={NO_DATA_TEXT}>
          {report.conta.conectada
            ? `Não há números coletados nem posts entre ${longLabel(periodo.inicio)} e ${longLabel(periodo.fim)}. Escolha outro período ou confira se a coleta da conta está ligada.`
            : 'A conta do Instagram não está conectada. Conecte a conta para o painel coletar os números.'}
        </NoDataState>
      ) : (
        <>
          <section className="rp-kpis" aria-label="Indicadores do período">
            <MetricCard label="Alcance total" metric={report.alcance} days={periodo.dias} />
            <MetricCard label="Interações" metric={report.interacoes} days={periodo.dias} />
            <FollowersCard report={report} />
          </section>

          <Card label="Alcance por dia">
            <div className="rp-card-body">
              <Eyebrow>Alcance por dia</Eyebrow>
              {series.length >= 2 ? (
                <LineChart id="rp-reach" series={series} labels={axisLabels(report)} ariaLabel={`Alcance por dia de ${longLabel(periodo.inicio)} a ${longLabel(periodo.fim)}`} />
              ) : (
                <p>Há poucos dias com dado de alcance para desenhar o gráfico.</p>
              )}
            </div>
          </Card>

          <section className="rp-split" aria-label="Posts e horários">
            <Card label="Melhor post">
              <div className="rp-card-body">
                <Eyebrow>Melhor post (maior alcance)</Eyebrow>
                {best ? (
                  <>
                    <h2>{best.titulo}</h2>
                    <p>
                      {best.tipo} · {best.data} às {best.hora}
                    </p>
                    <ul className="rp-list">
                      <li>
                        Alcance <b>{formatInt(best.alcance)}</b>
                      </li>
                      <li>
                        Interações <b>{num(best.interacoes)}</b>
                      </li>
                    </ul>
                    {best.link && (
                      <a href={best.link} target="_blank" rel="noreferrer" className="pn-link">
                        Abrir no Instagram
                      </a>
                    )}
                  </>
                ) : (
                  <p>{pubs && pubs.total > 0 ? 'Os posts deste período ainda não têm número de alcance coletado.' : 'Nenhum post publicado neste período.'}</p>
                )}
              </div>
            </Card>

            <Card label="Publicações">
              <div className="rp-card-body">
                <Eyebrow>Publicações por tipo</Eyebrow>
                {pubs ? (
                  <>
                    <ul className="rp-list">
                      {pubs.porTipo.map((t) => (
                        <li key={t.tipo}>
                          {t.rotulo} <b>{t.quantidade}</b>
                        </li>
                      ))}
                      <li>
                        Total <b>{pubs.total}</b>
                      </li>
                    </ul>
                    <p>Período anterior: {pubs.anterior === null ? NO_DATA.toLowerCase() : `${pubs.anterior} ${pubs.anterior === 1 ? 'publicação' : 'publicações'}`}</p>
                  </>
                ) : (
                  <p>O painel ainda não guardou os posts desta conta.</p>
                )}
              </div>
            </Card>
          </section>

          <Card label="Melhores horários">
            <div className="rp-card-body">
              <Eyebrow>Melhores horários para publicar</Eyebrow>
              {times ? (
                <>
                  <h2>{times.faixa}</h2>
                  <p>
                    Média de {formatInt(times.mediaOnline)} seguidores online nessas duas horas
                    {times.pico ? `; o pico da semana é ${times.pico}` : ''}. Leitura do público de {collectedLabel(times.lidoEm)}, a mais recente (não é só do período).
                  </p>
                </>
              ) : (
                <p>Sem leitura de seguidores online ainda. A Meta só entrega horários de contas com 100 seguidores ou mais, e a leitura é semanal.</p>
              )}
            </div>
          </Card>

          {periodo.dias <= 31 && (
            <Card label="Dia a dia">
              <div className="rp-card-body">
                <Eyebrow>Dia a dia</Eyebrow>
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th scope="col">Dia</th>
                      <th scope="col">Alcance</th>
                      <th scope="col">Interações</th>
                      <th scope="col">Seguidores novos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.dias.map((d) => (
                      <tr key={d.dia}>
                        <td>{longLabel(d.dia)}</td>
                        {[d.alcance, d.interacoes, d.seguidoresNovos].map((v, i) => (
                          <td key={i} className={v === null ? 'rp-none' : undefined}>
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
          <div className="rp-card-body">
            <Eyebrow>Avisos</Eyebrow>
            <ul className="rp-notices">
              {report.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </Card>
      )}
      {report.diasProvisorios > 0 && <p className="pn-note">{report.diasProvisorios} dias deste período ainda são provisórios: a Meta pode ajustar os números em até 48 horas.</p>}
    </>
  );
}

/** A página do relatório: carrega o relatório calculado, e deixa imprimir, salvar em PDF ou baixar o CSV. */
export default function ReportDocument({ tipo }: { tipo: ReportType }) {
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
    <main className="pn-page rp-doc">
      <div className="rp-toolbar">
        <Link href="/relatorios" className="pn-link">
          ← Todos os relatórios
        </Link>
        <div className="rp-toolbar-actions">
          <button type="button" className="btn btn-quiet btn-small" onClick={onCsv} disabled={!ready || busy}>
            {busy ? 'Gerando…' : 'Baixar CSV'}
          </button>
          <button type="button" className="btn btn-primary btn-small" onClick={() => window.print()} disabled={!ready}>
            Imprimir / salvar em PDF
          </button>
        </div>
      </div>
      {csvError && (
        <p className="rp-error" role="alert">
          {csvError}
        </p>
      )}

      {state.status === 'loading' && (
        <section className="rp-kpis" aria-busy="true" aria-label="Carregando o relatório">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </section>
      )}
      {state.status === 'error' && (
        <div className="pn-empty" role="alert">
          <h2>Não foi possível montar o relatório</h2>
          <p>{state.message}</p>
          <div className="pn-empty-actions">
            <button type="button" className="btn btn-primary" onClick={reload}>
              Tentar de novo
            </button>
            <Link className="btn btn-quiet" href="/relatorios">
              Voltar aos relatórios
            </Link>
          </div>
        </div>
      )}
      {state.status === 'ok' && <ReportBody report={state.data} />}
    </main>
  );
}
