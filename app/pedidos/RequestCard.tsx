import Link from 'next/link';
import { useState } from 'react';
import { BRIEFING_FORMAT_LABEL, type RequestDetail, type RequestView } from '@/lib/agents/order-types';
import { REQUEST_STATE_LABEL } from '@/lib/agents/task-types';
import { EYEBROW, btn } from '@/styles/agencia';
import TaskCard from './TaskCard';
import { ACTIONS, CARD, CHIP, DOT, HINT, requestTone } from '@/styles/pedidos';
import type { Work } from './use-orders';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function Progress({ pedido }: { pedido: RequestView }) {
  const { porAgente, trabalhando } = pedido.resumo;
  if (porAgente.length === 0) return <p className={HINT}>Sem tarefas neste pedido.</p>;
  return (
    <ul className="flex flex-col gap-1.5 m-0 p-0 list-none" aria-label="Andamento por agente">
      {porAgente.map((a) => {
        const working = trabalhando.includes(a.agent);
        return (
          <li key={a.agent} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-3 py-2 rounded-(--radius-control) bg-surface-high text-[0.8125rem] data-[working=true]:bg-accent-wash" data-working={working}>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              {working && <i className={DOT} aria-hidden="true" />}
              {a.nome}
            </span>
            <span className="text-muted">
              {working ? 'trabalhando agora' : `${a.entregues} de ${a.total} ${a.total === 1 ? 'entregue' : 'entregues'}`}
              {a.falhas > 0 && <b className="text-danger font-semibold"> · {a.falhas} {a.falhas === 1 ? 'falhou' : 'falharam'}</b>}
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
    <article className={`${CARD} gap-3.5 data-[estado=cancelado]:opacity-70`} data-open={open} data-estado={view.estado} aria-label={`Pedido: ${pedido.titulo}`}>
      <header className="flex items-start justify-between gap-3 max-[641px]:flex-col">
        <div>
          <span className={EYEBROW}>
            {dateFormat.format(new Date(pedido.createdAt))}
            {posts > 0 && ` · ${posts} ${posts === 1 ? 'post' : 'posts'}`}
            {pedido.briefing.formato && ` · ${BRIEFING_FORMAT_LABEL[pedido.briefing.formato]}`}
          </span>
          <h3 className="my-1 font-display text-[1.125rem] font-semibold [overflow-wrap:anywhere]">{pedido.titulo}</h3>
          <p className="text-muted text-[0.875rem] [overflow-wrap:anywhere]">{pedido.briefing.objetivo}</p>
        </div>
        <span className={`${CHIP} ${requestTone(view.estado)}`}>
          {view.estado === 'em_andamento' && <i className={DOT} aria-hidden="true" />}
          {REQUEST_STATE_LABEL[view.estado]}
        </span>
      </header>

      <Progress pedido={view} />

      {working && (
        <p className="flex items-center gap-2 text-[0.8125rem] font-medium" role="status" aria-live="polite">
          <i className={DOT} aria-hidden="true" /> {work.line}
        </p>
      )}

      <div className={ACTIONS}>
        <button type="button" className={btn('quiet', 'sm')} aria-expanded={open} onClick={onToggle}>
          {open ? 'Fechar' : 'Abrir pedido'}
        </button>
        {resumo.aguardandoVoce > 0 && (
          <Link className={btn('primary', 'sm')} href="/aprovacoes">
            Ver em Aprovações ({resumo.aguardandoVoce})
          </Link>
        )}
      </div>

      {open && (
        <div className="flex flex-col gap-3.5 pt-3.5 border-t border-line">
          {!detail ? (
            <p className={HINT} aria-busy="true">
              Carregando as tarefas…
            </p>
          ) : (
            <>
              <ul className="flex flex-col gap-3 m-0 p-0 list-none">
                {detail.tarefas.map((t) => (
                  <TaskCard key={t.id} task={t} objetivo={detail.briefing.objetivo} />
                ))}
              </ul>
              <div className={ACTIONS}>
                {canRun && (
                  <button type="button" className={btn('primary', 'sm')} disabled={anyWork} onClick={() => onExecute(false)}>
                    {working ? 'Trabalhando…' : 'Executar tarefas pendentes'}
                  </button>
                )}
                {canRetry && (
                  <button type="button" className={btn('quiet', 'sm')} disabled={anyWork} onClick={() => onExecute(true)}>
                    Tentar de novo o que falhou
                  </button>
                )}
                {canCancel &&
                  (confirming ? (
                    <>
                      <span className={HINT}>O que ainda está na fila será recusado. O que já foi entregue continua em Aprovações.</span>
                      <button type="button" className={btn('danger', 'sm')} disabled={anyWork} onClick={() => { setConfirming(false); onCancel(); }}>
                        Cancelar o pedido
                      </button>
                      <button type="button" className={btn('quiet', 'sm')} onClick={() => setConfirming(false)}>
                        Manter
                      </button>
                    </>
                  ) : (
                    <button type="button" className={btn('quiet', 'sm')} disabled={anyWork} onClick={() => setConfirming(true)}>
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
