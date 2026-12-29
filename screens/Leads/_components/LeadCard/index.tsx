'use client';

import { useId } from 'react';
import { dayKeySaoPaulo } from '@/lib/ai/budget';
import { followUpReason } from '@/lib/leads/follow-up';
import { nextActionState } from '@/lib/leads/lead';
import { LEAD_ORIGIN_LABEL, LEAD_STAGES, LEAD_STAGE_LABEL, isLeadStage } from '@/lib/leads/lead-types';
import { formatMoney, nextActionText } from '@/lib/leads/lead-view';
import type { LeadCardProps } from './types';

/** O cartão de um lead no quadro: abre o painel pelo nome, move pelo menu (teclado) ou arrastando (mouse e toque). */
export default function LeadCard({
  lead,
  hoje,
  funnelTitle,
  busy,
  dragging,
  onOpen,
  onMove,
  onDragStart,
  onDragEnd
}: LeadCardProps) {
  const uid = useId();
  const state = nextActionState(lead, hoje);
  const action = nextActionText(lead.proximaAcao, lead.proximaData, state);
  const reason = followUpReason(lead, dayKeySaoPaulo(new Date()));
  const money = formatMoney(lead.valorCentavos);
  const origin = lead.origem === 'funil' && funnelTitle ? `${LEAD_ORIGIN_LABEL.funil}: ${funnelTitle}` : LEAD_ORIGIN_LABEL[lead.origem];

  return (
    <li
      className="ld-card"
      data-busy={busy}
      data-dragging={dragging}
      data-action={state ?? undefined}
      draggable={!busy}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', lead.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="ld-card-name" onClick={onOpen}>
        {lead.nome}
      </button>
      {lead.contato && <span className="ld-card-contact">{lead.contato}</span>}
      <span className="ld-card-origin">{origin}</span>
      <span className="ld-card-money" data-empty={money === null}>
        {money ?? 'Sem valor'}
      </span>
      {action && (
        <span className="ld-card-action" data-state={state ?? undefined}>
          <span className="ld-card-action-label">Próxima ação</span>
          {action}
        </span>
      )}
      {reason?.tipo === 'parado' && <span className="ld-card-stale">Parado há {reason.dias} dias</span>}
      <label className="ld-move" htmlFor={`${uid}-mover`}>
        <span className="ld-sr">Mover {lead.nome} para</span>
        <select id={`${uid}-mover`} value={lead.estagio} disabled={busy} onChange={(e) => isLeadStage(e.target.value) && onMove(e.target.value)}>
          {LEAD_STAGES.map((s) => (
            <option key={s} value={s}>
              {s === lead.estagio ? `Estágio: ${LEAD_STAGE_LABEL[s]}` : `Mover para: ${LEAD_STAGE_LABEL[s]}`}
            </option>
          ))}
        </select>
      </label>
    </li>
  );
}
