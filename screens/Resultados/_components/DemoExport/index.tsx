'use client';

import {
  PN_NOTE,
  PN_REPORT_ACTIONS,
  PN_REPORT_H3,
  PN_REPORT_HEAD,
  PN_REPORT_STATS,
  PN_STAT,
  PN_STAT_DD,
  PN_STAT_DT,
  PN_STATUS
} from '@/styles/painel';
import Card from '@/components/ui/Card';
import DemoNote from '@/components/ui/DemoNote';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import Underline from '@/components/ui/Underline';
import { MOCK_REPORTS, type MockReport } from '@/lib/mock/painel';

const STATUS_LABELS: Record<MockReport['status'], string> = { pronto: 'Pronto', gerando: 'Gerando', agendado: 'Agendado' };

/** Os relatórios de exemplo: os prontos, o que está sendo gerado e o que sai sozinho em dia marcado. Sem exportação: os números são inventados. */
export default function DemoExport() {
  const ready = MOCK_REPORTS.filter((r) => r.status === 'pronto').length;
  const scheduled = MOCK_REPORTS.find((r) => r.status === 'agendado');

  return (
    <>
      <DemoNote />

      <p>
        Você tem <Hot>{ready} relatórios prontos</Hot>
        {scheduled && (
          <>
            {' '}
            e um <Underline>sai sozinho em {scheduled.nextRun}</Underline>
          </>
        )}
        .
      </p>

      <section className="flex flex-col gap-3" aria-label="Relatórios">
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
            {r.status === 'agendado' && r.nextRun && (
              <div className={PN_REPORT_ACTIONS}>
                <span className={PN_NOTE}>Próximo: {r.nextRun}</span>
              </div>
            )}
          </Card>
        ))}
      </section>
    </>
  );
}
