import type { RequestDetail } from '@/lib/agents/order-types';
import type { Work } from './use-orders';
import { CARD } from '@/styles/pedidos';

type StageState = 'feito' | 'agora' | 'espera';

/** Cor do texto e da bolinha de cada etapa: feita (cheia), agora (pulsando) ou na espera (só o contorno). */
const STAGE_TEXT: Record<StageState, string> = { feito: 'text-ink', agora: 'text-ink font-semibold', espera: 'text-muted' };
const STAGE_DOT: Record<StageState, string> = {
  feito: 'border-ok bg-ok',
  agora: 'border-accent bg-accent animate-[pd-pulse_1.2s_ease-in-out_infinite] motion-reduce:animate-none',
  espera: 'border-line-strong'
};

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
    <div className={`${CARD} gap-4`} role="status" aria-live="polite" aria-label="Andamento do pedido">
      <ol className="flex flex-col gap-2.5 m-0 p-0 list-none">
        {stages.map((s) => (
          <li key={s.id} className={`flex items-center gap-2.5 text-[0.875rem] ${STAGE_TEXT[s.state]}`}>
            <i className={`w-2.5 h-2.5 border-2 rounded-full ${STAGE_DOT[s.state]}`} aria-hidden="true" />
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
      <p className="text-muted text-[0.8125rem]">{work.line} A IA leva alguns segundos por tarefa; pode deixar esta página aberta.</p>
    </div>
  );
}
