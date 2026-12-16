'use client';

import { Card, DemoNote, Eyebrow, Hot, NoDataState, Sentence, Underline } from '@/components/painel/ui';
import { MOCK_REPORTS, reportToCsv, type MockReport } from '@/lib/mock/painel';
import { useDemoMode } from '@/lib/use-demo';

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

/** Relatórios da conta: os prontos, o que está sendo gerado e o que sai sozinho em dia marcado. */
export default function ReportsView() {
  const { demo } = useDemoMode();

  if (!demo) {
    return (
      <main className="pn-page">
        <NoDataState title="Ainda não há relatórios">
          Os relatórios mensais, semanais e de campanha saem dos números coletados da conta. Eles aparecem aqui quando a coleta estiver ligada.
        </NoDataState>
      </main>
    );
  }

  const ready = MOCK_REPORTS.filter((r) => r.status === 'pronto').length;
  const scheduled = MOCK_REPORTS.find((r) => r.status === 'agendado');

  return (
    <main className="pn-page">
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

      <section className="pn-report-grid" aria-label="Relatórios">
        {MOCK_REPORTS.map((r) => (
          <Card key={r.id}>
            <div className="pn-report-head">
              <div>
                <h3>{r.title}</h3>
                <Eyebrow>
                  {r.kind} · {r.period}
                </Eyebrow>
              </div>
              <span className="pn-status" data-status={r.status}>
                {STATUS_LABELS[r.status]}
              </span>
            </div>
            <dl className="pn-stats pn-report-stats">
              {r.highlights.map((h) => (
                <div key={h.label} className="pn-stat">
                  <dt>{h.label}</dt>
                  <dd style={{ fontSize: '1.0625rem' }}>{h.value}</dd>
                </div>
              ))}
            </dl>
            <div className="pn-report-actions">
              <button type="button" className="btn btn-primary btn-small" onClick={() => downloadCsv(r)} disabled={r.status === 'gerando'}>
                Baixar CSV
              </button>
              <span className="pn-note" title="A exportação em PDF chega depois">
                PDF em breve
              </span>
              {r.status === 'agendado' && r.nextRun && <span className="pn-note">Próximo: {r.nextRun}</span>}
            </div>
          </Card>
        ))}
      </section>
    </main>
  );
}
