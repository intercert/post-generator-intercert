'use client';

import './pedidos.css';
import Link from 'next/link';
import BriefingForm from './BriefingForm';
import RequestCard from './RequestCard';
import Stages from './Stages';
import { useOrders } from './use-orders';

/** Pedidos à agência: o briefing guiado, os pedidos com o andamento por agente e o rascunho de cada tarefa. */
export default function OrdersView() {
  const o = useOrders();
  const busy = o.work !== null;

  return (
    <main className="pn-page pd-page">
      <header className="pd-head">
        <div>
          <span className="pn-eyebrow">Agência</span>
          <h1>Pedidos</h1>
          <p>Conte o que você precisa. O coordenador divide o pedido em tarefas, os agentes escrevem e conferem, e tudo espera a sua decisão antes de ir para o ar.</p>
        </div>
        <Link className="btn btn-quiet btn-small" href="/aprovacoes">
          Ver em Aprovações
        </Link>
      </header>

      <div className="pd-layout">
        <div className="pd-side">
          <BriefingForm busy={busy} onSubmit={o.submit} />
          {o.work && <Stages work={o.work} detail={o.detail} />}
          {o.notices.length > 0 && (
            <div className="pd-banner" role="status">
              {o.notices.map((n) => (
                <p key={n}>{n}</p>
              ))}
            </div>
          )}
          {o.error && (
            <div className="pd-banner" data-kind="erro" role="alert">
              <p>{o.error}</p>
              <button type="button" className="btn btn-quiet btn-small" onClick={o.clearError}>
                Dispensar
              </button>
            </div>
          )}
        </div>

        <section className="pd-list" aria-label="Pedidos" aria-busy={o.list.status === 'loading'}>
          <h2 className="pd-list-title">Seus pedidos</h2>
          {o.list.status === 'loading' && (
            <div className="pd-card pd-skeleton" aria-label="Carregando os pedidos">
              <i />
              <i />
              <i />
            </div>
          )}
          {o.list.status === 'error' && (
            <div className="pd-card pd-empty" role="alert">
              <h3>Não foi possível ler os pedidos</h3>
              <p>{o.list.message}</p>
              <button type="button" className="btn btn-primary btn-small" onClick={() => void o.reload()}>
                Tentar de novo
              </button>
            </div>
          )}
          {o.list.status === 'ok' && o.list.pedidos.length === 0 && (
            <div className="pd-card pd-empty">
              <h3>Nenhum pedido ainda</h3>
              <p>Escolha um modelo ao lado ou descreva o que você precisa. O primeiro pedido costuma levar menos de um minuto.</p>
            </div>
          )}
          {o.list.status === 'ok' &&
            o.list.pedidos.map((p) => (
              <RequestCard
                key={p.id}
                pedido={p}
                detail={o.openId === p.id ? o.detail : null}
                open={o.openId === p.id}
                work={o.work}
                onToggle={() => o.open(o.openId === p.id ? null : p.id)}
                onExecute={(refazer) => void o.execute(p.id, refazer)}
                onCancel={() => void o.cancel(p.id)}
              />
            ))}
        </section>
      </div>
    </main>
  );
}
