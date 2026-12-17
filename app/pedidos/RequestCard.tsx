import Link from 'next/link';
import { useState } from 'react';
import { BRIEFING_FORMAT_LABEL, type RequestDetail, type RequestView } from '@/lib/agents/order-types';
import { REQUEST_STATE_LABEL } from '@/lib/agents/task-types';
import TaskCard from './TaskCard';
import type { Work } from './use-orders';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function Progress({ pedido }: { pedido: RequestView }) {
  const { porAgente, trabalhando } = pedido.resumo;
  if (porAgente.length === 0) return <p className="pd-hint">Sem tarefas neste pedido.</p>;
  return (
    <ul className="pd-agents" aria-label="Andamento por agente">
      {porAgente.map((a) => {
        const working = trabalhando.includes(a.agent);
        return (
          <li key={a.agent} data-working={working}>
            <span className="pd-agent-name">
              {working && <i className="pd-dot" aria-hidden="true" />}
              {a.nome}
            </span>
            <span className="pd-agent-count">
              {working ? 'trabalhando agora' : `${a.entregues} de ${a.total} ${a.total === 1 ? 'entregue' : 'entregues'}`}
              {a.falhas > 0 && <b> · {a.falhas} {a.falhas === 1 ? 'falhou' : 'falharam'}</b>}
              {!working && a.naFila > 0 && ` · ${a.naFila} na fila`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Um pedido da lista: andamento por agente e, aberto, as tarefas com o rascunho de cada uma. */
export default function RequestCard({
  pedido,
  detail,
  open,
  work,
  onToggle,
  onExecute,
  onCancel
}: {
  pedido: RequestView;
  detail: RequestDetail | null;
  open: boolean;
  work: Work | null;
  onToggle: () => void;
  onExecute: (refazer: boolean) => void;
  onCancel: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const view = detail ?? pedido;
  const working = work !== null && work.id === pedido.id;
  const anyWork = work !== null;
  const { resumo } = view;
  const canRun = view.estado !== 'cancelado' && resumo.porEstado.pendente > 0;
  const canRetry = view.estado !== 'cancelado' && resumo.porEstado.falhou > 0;
  const canCancel = view.estado === 'planejado' || view.estado === 'em_andamento' || view.estado === 'rascunho';
  const posts = pedido.resumo.porAgente.find((a) => a.agent === 'redator')?.total ?? 0;

  return (
    <article className="pd-card pd-request" data-open={open} data-estado={view.estado} aria-label={`Pedido: ${pedido.titulo}`}>
      <header className="pd-request-head">
        <div>
          <span className="pn-eyebrow">
            {dateFormat.format(new Date(pedido.createdAt))}
            {posts > 0 && ` · ${posts} ${posts === 1 ? 'post' : 'posts'}`}
            {pedido.briefing.formato && ` · ${BRIEFING_FORMAT_LABEL[pedido.briefing.formato]}`}
          </span>
          <h3>{pedido.titulo}</h3>
          <p className="pd-request-goal">{pedido.briefing.objetivo}</p>
        </div>
        <span className="pd-chip" data-pedido={view.estado}>
          {view.estado === 'em_andamento' && <i className="pd-dot" aria-hidden="true" />}
          {REQUEST_STATE_LABEL[view.estado]}
        </span>
      </header>

      <Progress pedido={view} />

      {working && (
        <p className="pd-live" role="status" aria-live="polite">
          <i className="pd-dot" aria-hidden="true" /> {work.line}
        </p>
      )}

      <div className="pd-actions">
        <button type="button" className="btn btn-quiet btn-small" aria-expanded={open} onClick={onToggle}>
          {open ? 'Fechar' : 'Abrir pedido'}
        </button>
        {resumo.aguardandoVoce > 0 && (
          <Link className="btn btn-primary btn-small" href="/aprovacoes">
            Ver em Aprovações ({resumo.aguardandoVoce})
          </Link>
        )}
      </div>

      {open && (
        <div className="pd-detail">
          {!detail ? (
            <p className="pd-hint" aria-busy="true">
              Carregando as tarefas…
            </p>
          ) : (
            <>
              <ul className="pd-tasks">
                {detail.tarefas.map((t) => (
                  <TaskCard key={t.id} task={t} objetivo={detail.briefing.objetivo} />
                ))}
              </ul>
              <div className="pd-actions">
                {canRun && (
                  <button type="button" className="btn btn-primary btn-small" disabled={anyWork} onClick={() => onExecute(false)}>
                    {working ? 'Trabalhando…' : 'Executar tarefas pendentes'}
                  </button>
                )}
                {canRetry && (
                  <button type="button" className="btn btn-quiet btn-small" disabled={anyWork} onClick={() => onExecute(true)}>
                    Tentar de novo o que falhou
                  </button>
                )}
                {canCancel &&
                  (confirming ? (
                    <>
                      <span className="pd-hint">O que ainda está na fila será recusado. O que já foi entregue continua em Aprovações.</span>
                      <button type="button" className="btn btn-danger btn-small" disabled={anyWork} onClick={() => { setConfirming(false); onCancel(); }}>
                        Cancelar o pedido
                      </button>
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => setConfirming(false)}>
                        Manter
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-quiet btn-small" disabled={anyWork} onClick={() => setConfirming(true)}>
                      Cancelar pedido
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}
