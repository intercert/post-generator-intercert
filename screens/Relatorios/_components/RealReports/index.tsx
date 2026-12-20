'use client';

import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import {
  BTN_PRIMARY_SM,
  BTN_QUIET_SM,
  PN_NOTE,
  PN_PAGE,
  PN_REPORT_ACTIONS,
  PN_REPORT_GRID,
  PN_REPORT_H3,
  PN_REPORT_HEAD,
  PN_SECTION_H2,
  PN_SECTION_HEAD
} from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import Underline from '@/components/ui/Underline';
import { addDays, longLabel } from '@/lib/account-view';
import { useAccountView } from '@/hooks/use-account-view';
import { closedMonths, closedWeeks, REPORT_TYPE_LABELS, reportPagePath, resolvePeriod, saoPauloDayOf, type ReportOption } from '@/lib/reports';
import { downloadReportCsv } from '../../download-csv';

const MONTHS = 3;
/** Campo de data do relatório de campanha. */
const DATE_INPUT = 'min-h-10 rounded-xl border border-line bg-surface px-3 text-ink [color-scheme:light_dark]';
const WEEKS = 4;

const noopSubscribe = () => () => {};

/** Hoje em São Paulo, o mesmo dia que a rota usa; vazio no servidor para não divergir na hidratação. */
function useSaoPauloToday(): string {
  return useSyncExternalStore(noopSubscribe, () => saoPauloDayOf(new Date()), () => '');
}

/** Os relatórios que o painel calcula na hora: os últimos meses e semanas fechados e o de campanha. */
export default function RealReports() {
  const today = useSaoPauloToday();
  const account = useAccountView();
  const router = useRouter();
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  if (!today) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/relatorios" />
        <section className={PN_REPORT_GRID} aria-busy="true" aria-label="Carregando os relatórios">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </section>
      </main>
    );
  }

  if (account && !account.conectada) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/relatorios" />
        <NoDataState title="Conecte o Instagram para ver relatórios">Os relatórios saem dos números coletados da conta. Eles aparecem aqui quando a conta estiver conectada e a coleta rodar.</NoDataState>
      </main>
    );
  }

  const yesterday = addDays(today, -1);

  async function csv(key: string, option: Pick<ReportOption, 'tipo' | 'inicio' | 'fim'>) {
    setBusyKey(key);
    setError('');
    try {
      await downloadReportCsv(option.tipo, option.inicio, option.fim);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível gerar o CSV.');
    } finally {
      setBusyKey('');
    }
  }

  /** Confere as datas da campanha com a mesma regra da rota, antes de gastar uma chamada. */
  function checkCampaign(): string | null {
    const result = resolvePeriod({ tipo: 'campanha', inicio: start, fim: end, today });
    return result.ok ? null : result.error;
  }

  function openCampaign(e: FormEvent) {
    e.preventDefault();
    const problem = checkCampaign();
    setError(problem ?? '');
    if (!problem) router.push(reportPagePath('campanha', start, end));
  }

  function campaignCsv() {
    const problem = checkCampaign();
    setError(problem ?? '');
    if (!problem) void csv('campanha', { tipo: 'campanha', inicio: start, fim: end });
  }

  const group = (title: string, options: ReportOption[]) => (
    <section className="flex flex-col gap-4" aria-label={title}>
      <div className={PN_SECTION_HEAD}>
        <h2 className={PN_SECTION_H2}>{title}</h2>
      </div>
      <div className={PN_REPORT_GRID}>
        {options.map((o) => {
          const key = `${o.tipo}-${o.inicio}`;
          return (
            <Card key={key}>
              <div className={PN_REPORT_HEAD}>
                <div>
                  <h3 className={PN_REPORT_H3}>{o.titulo}</h3>
                  <Eyebrow>
                    {REPORT_TYPE_LABELS[o.tipo]} · {longLabel(o.inicio)} a {longLabel(o.fim)}
                  </Eyebrow>
                </div>
              </div>
              <div className={PN_REPORT_ACTIONS}>
                <Link href={reportPagePath(o.tipo, o.inicio, o.fim)} className={BTN_PRIMARY_SM}>
                  Abrir relatório
                </Link>
                <button type="button" className={BTN_QUIET_SM} onClick={() => void csv(key, o)} disabled={busyKey === key}>
                  {busyKey === key ? 'Gerando…' : 'Baixar CSV'}
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );

  return (
    <main className={PN_PAGE}>
      <PageHeader href="/relatorios" />
      <Sentence>
        Abra o <Hot>relatório do mês</Hot> ou da <Underline>semana</Underline>, ou monte o de um período.
      </Sentence>
      <p className={PN_NOTE}>Os relatórios são calculados agora, com os números que o painel já coletou. Dia sem dado da Meta aparece como “sem dado”, nunca como zero.</p>

      {error && (
        <p className="text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      )}

      {group('Meses fechados', closedMonths(today, MONTHS))}
      {group('Últimas semanas', closedWeeks(today, WEEKS))}

      <section className="flex flex-col gap-4" aria-label="Relatório por período">
        <div className={PN_SECTION_HEAD}>
          <h2 className={PN_SECTION_H2}>Relatório por período</h2>
        </div>
        <Card>
          <form className="flex flex-wrap items-end gap-x-4 gap-y-3" onSubmit={openCampaign}>
            <label className="flex flex-col gap-1.5 text-[0.8125rem] text-muted">
              Data inicial
              <input className={DATE_INPUT} type="date" value={start} max={yesterday} onChange={(e) => setStart(e.target.value)} required />
            </label>
            <label className="flex flex-col gap-1.5 text-[0.8125rem] text-muted">
              Data final
              <input className={DATE_INPUT} type="date" value={end} max={yesterday} onChange={(e) => setEnd(e.target.value)} required />
            </label>
            <button type="submit" className={BTN_PRIMARY_SM}>
              Abrir relatório
            </button>
            <button type="button" className={BTN_QUIET_SM} onClick={campaignCsv} disabled={busyKey === 'campanha'}>
              {busyKey === 'campanha' ? 'Gerando…' : 'Baixar CSV'}
            </button>
          </form>
          <p className={PN_NOTE}>Vai até ontem, no máximo 366 dias, e compara com os dias imediatamente antes.</p>
        </Card>
      </section>
    </main>
  );
}
