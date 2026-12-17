import type { RequestDetail } from '@/lib/agents/order-types';
import type { Work } from './use-orders';

type StageState = 'feito' | 'agora' | 'espera';

/** As etapas de um pedido em andamento: o plano do coordenador e cada agente, para o dono ver que a IA está trabalhando. */
export default function Stages({ work, detail }: { work: Work; detail: RequestDetail | null }) {
  const agents = detail?.resumo.porAgente ?? [];
  const running = agents.some((a) => a.emAndamento > 0);
  const stages: Array<{ id: string; label: string; state: StageState }> = [
    { id: 'plano', label: 'Coordenador planeja', state: detail ? 'feito' : 'agora' },
    ...(agents.length > 0
      ? agents.map((a, i) => {
          const done = a.naFila === 0 && a.emAndamento === 0;
          const firstWaiting = !running && agents.slice(0, i).every((b) => b.naFila === 0 && b.emAndamento === 0) && !done;
          return { id: a.agent, label: `${a.nome} ${a.agent === 'redator' ? 'escreve' : a.agent === 'revisor-de-marca' ? 'confere' : 'trabalha'}`, state: (done ? 'feito' : a.emAndamento > 0 || firstWaiting ? 'agora' : 'espera') as StageState };
        })
      : [
          { id: 'redator', label: 'Redator escreve', state: 'espera' as StageState },
          { id: 'revisor-de-marca', label: 'Revisor de marca confere', state: 'espera' as StageState }
        ])
  ];
  return (
    <div className="pd-card pd-stages" role="status" aria-live="polite" aria-label="Andamento do pedido">
      <ol>
        {stages.map((s) => (
          <li key={s.id} data-state={s.state}>
            <i aria-hidden="true" />
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
      <p>{work.line} A IA leva alguns segundos por tarefa; pode deixar esta página aberta.</p>
    </div>
  );
}
