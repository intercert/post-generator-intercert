'use client';

import {
  BTN_PRIMARY_SM,
  PN_NOTE,
  PN_PAGE,
  PN_REPORT_ACTIONS,
  PN_REPORT_GRID,
  PN_REPORT_H3,
  PN_REPORT_HEAD,
  PN_REPORT_STATS,
  PN_STAT,
  PN_STAT_DD,
  PN_STAT_DT,
  PN_STATUS
} from '@/app/_painel/estilos';
import { Card, DemoNote, Eyebrow, Hot, Sentence, Underline } from '@/components/painel/ui';
import { MOCK_REPORTS, reportToCsv, type MockReport } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';
import RealReports from './RealReports';

const STATUS_LABELS: Record<MockReport['status'], string> = { pronto: 'Pronto', gerando: 'Gerando', agendado: 'Agendado' };

/** Baixa o relatório como CSV (ponto e vírgula, para o Excel em português). Funciona com os dados de exemplo. */
function downloadCsv(report: MockReport) {
  const blob = new Blob(['﻿', reportToCsv(report)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${report.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Relatórios da conta. Com o exemplo ligado, os relatórios de mentira; desligado, os calculados na hora dos números coletados. */
export default function ReportsView() {
  const { demo } = useDemoMode();
  return demo ? <DemoReports /> : <RealReports />;
}

/** Os relatórios de exemplo: os prontos, o que está sendo gerado e o que sai sozinho em dia marcado. */
function DemoReports() {
  const ready = MOCK_REPORTS.filter((r) => r.status === 'pronto').length;
  const scheduled = MOCK_REPORTS.find((r) => r.status === 'agendado');

  return (
    <main className={PN_PAGE}>
      <DemoNote />

      <Sentence>
        Você tem <Hot>{ready} relatórios prontos</Hot>
        {scheduled && (
          <>
            {' '}
            e um <Underline>sai sozinho em {scheduled.nextRun}</Underline>
          </>
        )}
        .
      </Sentence>

      <section className={PN_REPORT_GRID} aria-label="Relatórios">
        {MOCK_REPORTS.map((r) => (
          <Card key={r.id}>
            <div className={PN_REPORT_HEAD}>
              <div>
                <h3 className={PN_REPORT_H3}>{r.title}</h3>
                <Eyebrow>
                  {r.kind} · {r.period}
                </Eyebrow>
              </div>
              <span className={PN_STATUS} data-status={r.status}>
                {STATUS_LABELS[r.status]}
              </span>
            </div>
            <dl className={PN_REPORT_STATS}>
              {r.highlights.map((h) => (
                <div key={h.label} className={PN_STAT}>
                  <dt className={PN_STAT_DT}>{h.label}</dt>
                  <dd className={PN_STAT_DD} style={{ fontSize: '1.0625rem' }}>{h.value}</dd>
                </div>
              ))}
            </dl>
            <div className={PN_REPORT_ACTIONS}>
              <button type="button" className={BTN_PRIMARY_SM} onClick={() => downloadCsv(r)} disabled={r.status === 'gerando'}>
                Baixar CSV
              </button>
              <span className={PN_NOTE} title="A exportação em PDF chega depois">
                PDF em breve
              </span>
              {r.status === 'agendado' && r.nextRun && <span className={PN_NOTE}>Próximo: {r.nextRun}</span>}
            </div>
          </Card>
        ))}
      </section>
    </main>
  );
}
