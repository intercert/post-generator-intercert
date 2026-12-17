'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FUNNEL_GOAL_LABEL, FUNNEL_PACE_LABEL, MAX_SEND_PIECES, type FunnelPieceEdit, type FunnelStage, type FunnelView } from '@/lib/agents/funnel-types';
import { NO_DATA, countPieces, countsLine, formatCreated, funnelActions, funnelStatus, groupByStage, nextStep, plural, sendBatch, textOrNoData } from '@/lib/agents/funnel-view';
import StageBand from './StageBand';
import type { Notice } from './use-funnels';

/** O funil aberto: resumo, o que falta fazer, as ações do dono e as quatro faixas que afunilam. */
export default function FunnelBoard({
  funil,
  sending,
  writing,
  archiving,
  notice,
  onDismissNotice,
  onSend,
  onWrite,
  onSave,
  onArchive
}: {
  funil: FunnelView;
  sending: FunnelStage | 'todas' | null;
  writing: string[];
  archiving: boolean;
  notice: Notice | null;
  onDismissNotice: () => void;
  onSend: (etapa?: FunnelStage) => void;
  onWrite: (pieceId: string) => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
  onArchive: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const status = funnelStatus(funil.estado);
  const actions = funnelActions(funil.estado);
  const step = nextStep(funil);
  const groups = groupByStage(funil);
  const all = sendBatch(funil);
  const counts = countPieces(funil.pecas);
  const brief = funil.briefing;
  const duracao = typeof brief?.duracaoDias === 'number' ? brief.duracaoDias : null;
  const busy = sending !== null;

  return (
    <article className="fn-board" aria-label={`Funil: ${textOrNoData(funil.titulo)}`} data-estado={funil.estado}>
      <header className="fn-card fn-board-head">
        <div className="fn-board-title">
          <div>
            <span className="pn-eyebrow">Criado em {formatCreated(funil.createdAt)}</span>
            <h2>{textOrNoData(funil.titulo)}</h2>
          </div>
          <span className="fn-chip" data-tone={status.tone}>
            {status.label}
          </span>
        </div>
        <p className="fn-summary">{textOrNoData(funil.resumo)}</p>
        <p className="fn-board-count">{countsLine(counts)}</p>

        <details className="fn-brief">
          <summary>Ver o pedido que gerou este funil</summary>
          <dl>
            <div>
              <dt>Objetivo</dt>
              <dd>{textOrNoData(brief?.objetivo)}</dd>
            </div>
            <div>
              <dt>Tipo</dt>
              <dd>{(brief && FUNNEL_GOAL_LABEL[brief.tipo]) ?? NO_DATA}</dd>
            </div>
            <div>
              <dt>Oferta</dt>
              <dd>{textOrNoData(brief?.oferta)}</dd>
            </div>
            <div>
              <dt>Público</dt>
              <dd>{brief?.publico ? brief.publico : 'Não informado'}</dd>
            </div>
            <div>
              <dt>Duração</dt>
              <dd>{duracao === null ? NO_DATA : plural(duracao, 'dia', 'dias')}</dd>
            </div>
            <div>
              <dt>Ritmo</dt>
              <dd>{(brief && FUNNEL_PACE_LABEL[brief.ritmo]) ?? NO_DATA}</dd>
            </div>
            <div>
              <dt>Observações</dt>
              <dd>{brief?.observacoes ? brief.observacoes : 'Nenhuma'}</dd>
            </div>
          </dl>
        </details>
      </header>

      {notice && (
        <div className="fn-banner" data-tone={notice.tone === 'ok' ? 'ok' : 'erro'} role={notice.tone === 'ok' ? 'status' : 'alert'}>
          <p>{notice.text}</p>
          <span className="fn-banner-actions">
            {notice.href && (
              <Link className="btn btn-quiet btn-small" href={notice.href}>
                {notice.linkLabel ?? 'Abrir'}
              </Link>
            )}
            <button type="button" className="btn btn-quiet btn-small" onClick={onDismissNotice}>
              Dispensar
            </button>
          </span>
        </div>
      )}

      <div className="fn-banner" data-tone={step.kind === 'aprovar' ? 'espera' : step.kind === 'arquivado' ? 'neutro' : 'info'} role="status">
        <p>
          <strong>O que falta: </strong>
          {step.message}
        </p>
        {step.href && (
          <Link className="btn btn-quiet btn-small" href={step.href}>
            {step.linkLabel ?? 'Abrir'}
          </Link>
        )}
      </div>

      {!actions.somenteLeitura && (
        <div className="fn-toolbar" role="group" aria-label="Ações do funil">
          {funil.estado === 'aprovado' && all.podeEnviar && (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onSend()}>
              {sending === 'todas' ? 'Enviando à agência…' : all.rotulo}
            </button>
          )}
          {funil.estado === 'aprovado' && all.motivo && <span className="fn-hint">{all.motivo}</span>}
          {funil.estado === 'aprovado' && all.limitado && <span className="fn-hint">Cada envio leva até {MAX_SEND_PIECES} peças; as outras {all.total - all.ids.length} ficam para o próximo.</span>}
          {actions.arquivar && !confirming && (
            <button type="button" className="btn btn-quiet fn-toolbar-end" disabled={busy || archiving} onClick={() => setConfirming(true)}>
              Arquivar
            </button>
          )}
          {confirming && (
            <span className="fn-confirm fn-toolbar-end" role="group" aria-label="Confirmar o arquivamento">
              <span>Arquivar este funil? Ele fica só para consulta. Pedidos já enviados continuam em Pedidos.</span>
              <button
                type="button"
                className="btn btn-primary btn-small"
                disabled={archiving}
                onClick={() => {
                  onArchive();
                  setConfirming(false);
                }}
              >
                {archiving ? 'Arquivando…' : 'Sim, arquivar'}
              </button>
              <button type="button" className="btn btn-quiet btn-small" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
            </span>
          )}
        </div>
      )}

      <div className="fn-funnel">
        {groups.map((group, i) => (
          <StageBand
            key={group.etapa}
            group={group}
            index={i}
            estado={funil.estado}
            duracaoDias={duracao}
            pecasPorEnviar={sendBatch(funil, group.etapa)}
            sending={sending === group.etapa}
            busy={busy}
            writing={writing}
            onSend={() => onSend(group.etapa)}
            onWrite={onWrite}
            onSave={onSave}
          />
        ))}
      </div>
    </article>
  );
}
