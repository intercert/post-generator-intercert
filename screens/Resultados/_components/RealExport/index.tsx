'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, PN_NOTE } from '@/styles/painel';
import NoDataState from '@/components/ui/NoDataState';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { addDays, longLabel, PERIOD_DAYS } from '@/lib/account-view';
import { useAccountView } from '@/hooks/use-account-view';
import { closedMonths, closedWeeks, reportPagePath, resolvePeriod, saoPauloDayOf, type ReportOption } from '@/lib/reports';
import { downloadReportCsv } from '../../download-csv';
import type { RealExportProps } from './types';

const MONTHS = 3;
/** Campo de data do relatório de um período. */
const DATE_INPUT = 'min-h-10 rounded-xl border border-line bg-surface px-3 text-ink [color-scheme:light_dark]';
const WEEKS = 4;
const TITLE = 'text-[0.8125rem] font-semibold tracking-[0.06em] text-muted uppercase';

const noopSubscribe = () => () => {};

/** Hoje em São Paulo, o mesmo dia que a rota usa; vazio no servidor para não divergir na hidratação. */
function useSaoPauloToday(): string {
  return useSyncExternalStore(noopSubscribe, () => saoPauloDayOf(new Date()), () => '');
}

/** Os relatórios que o painel calcula na hora: o do período escolhido, meses e semanas fechados e o de duas datas. */
export default function RealExport({ period }: RealExportProps) {
  const today = useSaoPauloToday();
  const account = useAccountView();
  const router = useRouter();
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  if (!today) return <SkeletonCard />;

  if (account && !account.conectada) {
    return (
      <NoDataState title="Conecte o Instagram para ver relatórios">Os relatórios saem dos números coletados da conta. Eles aparecem aqui quando a conta estiver conectada e a coleta rodar.</NoDataState>
    );
  }

  const yesterday = addDays(today, -1);
  const days = PERIOD_DAYS[period];
  const chosen: ReportOption = {
    // Sete dias é o relatório semanal; os demais períodos saem como relatório de duas datas
    tipo: days === 7 ? 'semanal' : 'campanha',
    inicio: addDays(yesterday, -(days - 1)),
    fim: yesterday,
    titulo: `Últimos ${days} dias`
  };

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

  /** Confere as datas com a mesma regra da rota, antes de gastar uma chamada. */
  function checkRange(): string | null {
    const result = resolvePeriod({ tipo: 'campanha', inicio: start, fim: end, today });
    return result.ok ? null : result.error;
  }

  function openRange(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problem = checkRange();
    setError(problem ?? '');
    if (problem) return;
    // A janela modal fecha antes de sair da tela (ver ExportDialog)
    e.currentTarget.closest('dialog')?.close();
    router.push(reportPagePath('campanha', start, end));
  }

  function rangeCsv() {
    const problem = checkRange();
    setError(problem ?? '');
    if (!problem) void csv('datas', { tipo: 'campanha', inicio: start, fim: end });
  }

  const group = (title: string, options: ReportOption[]) => (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h3 className={TITLE}>{title}</h3>
      <ul className="flex flex-col">
        {options.map((o) => {
          const key = `${title}-${o.inicio}`;
          return (
            <li key={key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5">
              <div className="min-w-0">
                <p className="font-semibold">{o.titulo}</p>
                <p className={PN_NOTE}>
                  {longLabel(o.inicio)} a {longLabel(o.fim)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={reportPagePath(o.tipo, o.inicio, o.fim)} className={BTN_PRIMARY_SM}>
                  Abrir relatório
                </Link>
                <button type="button" className={BTN_QUIET_SM} onClick={() => void csv(key, o)} disabled={busyKey === key}>
                  {busyKey === key ? 'Gerando…' : 'Baixar CSV'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <>
      <p className={PN_NOTE}>Os relatórios são calculados agora, com os números que o painel já coletou. Dia sem dado da Meta aparece como “sem dado”, nunca como zero.</p>

      {error && (
        <p className="text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      )}

      {group('Período escolhido', [chosen])}
      {group('Meses fechados', closedMonths(today, MONTHS))}
      {group('Últimas semanas', closedWeeks(today, WEEKS))}

      <section className="flex flex-col gap-2" aria-label="Relatório por período">
        <h3 className={TITLE}>Entre duas datas</h3>
        <form className="flex flex-wrap items-end gap-x-4 gap-y-3" onSubmit={openRange}>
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
          <button type="button" className={BTN_QUIET_SM} onClick={rangeCsv} disabled={busyKey === 'datas'}>
            {busyKey === 'datas' ? 'Gerando…' : 'Baixar CSV'}
          </button>
        </form>
        <p className={PN_NOTE}>Vai até ontem, no máximo 366 dias, e compara com os dias imediatamente antes.</p>
      </section>
    </>
  );
}
