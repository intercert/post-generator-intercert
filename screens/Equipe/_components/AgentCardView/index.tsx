import { BTN_QUIET_OPEN, PN_CARD_BASE, PN_EYEBROW } from '@/styles/painel';
import { formatLastActivity, formatMicroUsd, formatRefusal } from '@/lib/agents/team-format';
import { formatInt } from '@/lib/format-number';
import type { AgentCardViewProps } from './types';

/** Texto de apoio (sob os números, nos cartões e na gaveta). */
const SUB = 'text-[0.8125rem] text-muted';

const STAT_DT = 'mb-0.5 font-mono text-[0.6875rem] tracking-[0.06em] text-muted uppercase';

const STAT_DD = 'font-mono text-[1.0625rem] tabular-nums';

const BADGE =
  'flex-none rounded-full border border-line px-2.5 py-[3px] text-[0.75rem] font-semibold data-[tone=on]:border-ok data-[tone=on]:bg-ok-wash data-[tone=on]:text-ok data-[tone=soon]:bg-surface-high data-[tone=soon]:text-muted';

export default function AgentCardView({ agent, now, selected, onOpen }: AgentCardViewProps) {
  const soon = agent.situacao === 'em-breve';
  return (
    <article
      className={`${PN_CARD_BASE} gap-3.5 p-6 ${selected ? 'border-accent-text' : 'border-line'}${soon ? ' border-dashed opacity-60' : ''}`}
      aria-label={agent.nome}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="mb-0.5 font-display text-[1.25rem] font-semibold tracking-[-0.02em]">{agent.nome}</h2>
          <span className={PN_EYEBROW}>{agent.papel}</span>
        </div>
        <span className={BADGE} data-tone={soon ? 'soon' : 'on'}>
          {soon ? 'Em breve' : 'Ativo'}
        </span>
      </header>
      <p className="text-[0.9375rem] text-ink">{agent.descricao}</p>
      {soon ? (
        <p className={SUB}>Ainda não trabalha: entra na equipe numa próxima versão.</p>
      ) : (
        <>
          <dl className="grid grid-cols-[1fr_1fr] gap-x-4 gap-y-3">
            <div>
              <dt className={STAT_DT}>Tarefas</dt>
              <dd className={STAT_DD}>{formatInt(agent.tasksTotal)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Custo</dt>
              <dd className={`${STAT_DD}${agent.costMicroUsd === null ? ' text-muted italic' : ''}`}>{formatMicroUsd(agent.costMicroUsd)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Recusa</dt>
              <dd className={`${STAT_DD}${agent.refusalRate === null ? ' text-muted italic' : ''}`}>{formatRefusal(agent.refusalRate)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Última atividade</dt>
              <dd className="text-[0.9375rem] tabular-nums [font-family:inherit]">{formatLastActivity(agent.lastActivityAt, now)}</dd>
            </div>
          </dl>
          <button type="button" className={BTN_QUIET_OPEN} onClick={onOpen} aria-haspopup="dialog" aria-label={`Ver detalhes: ${agent.nome}`}>
            Ver detalhes
          </button>
        </>
      )}
    </article>
  );
}
