import { PN_GRID, PN_KPI, PN_NUM, PN_NUM_MD, PN_NUM_NODATA, SPAN_3 } from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import { agentInfo } from '@/lib/agents/roster';
import { formatLastActivity, formatMicroUsd, formatRefusal, plural } from '@/lib/agents/team-format';
import { formatInt } from '@/lib/format-number';
import type { TotalsProps } from './types';

/** Texto de apoio (sob os números, nos cartões e na gaveta). */
const SUB = 'text-[0.8125rem] text-muted';

export default function Totals({ team, now }: TotalsProps) {
  const t = team.totals;
  const refused = team.mostRefused ? agentInfo(team.mostRefused.agent).nome : null;
  return (
    <section className={PN_GRID} aria-label="Totais da equipe">
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Tarefas da equipe">
        <Eyebrow>Tarefas</Eyebrow>
        <p className={PN_NUM}>{formatInt(t.tasksTotal)}</p>
        <span className={SUB}>
          {formatInt(t.approved)} aprovadas, {formatInt(t.refused)} recusadas
        </span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Custo da equipe">
        <Eyebrow>Custo estimado</Eyebrow>
        <p className={t.costMicroUsd === null ? PN_NUM_NODATA : PN_NUM}>{formatMicroUsd(t.costMicroUsd)}</p>
        <span className={SUB}>
          {plural(t.calls, 'chamada de IA', 'chamadas de IA')}, {plural(t.failures, 'falha', 'falhas')}
        </span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Taxa de recusa da equipe">
        <Eyebrow>Taxa de recusa</Eyebrow>
        <p className={t.refusalRate === null ? PN_NUM_NODATA : PN_NUM}>{formatRefusal(t.refusalRate)}</p>
        <span className={SUB}>{refused ? `Mais recusado: ${refused}` : `${plural(t.decided, 'decisão sua', 'decisões suas')} no período`}</span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Última atividade da equipe">
        <Eyebrow>Última atividade</Eyebrow>
        <p className={PN_NUM_MD}>{formatLastActivity(t.lastActivityAt, now)}</p>
        <span className={SUB}>Qualquer agente</span>
      </Card>
    </section>
  );
}
