'use client';

import './pedidos.css';
import Link from 'next/link';
import BriefingForm from './BriefingForm';
import RequestCard from './RequestCard';
import Stages from './Stages';
import { EYEBROW, PAGE, btn } from '@/app/_agencia/ui';
import { BANNER, CARD, SKELETON_BAR } from './ui';
import { useOrders } from './use-orders';

/** Pedidos à agência: o briefing guiado, os pedidos com o andamento por agente e o rascunho de cada tarefa. */
export default function OrdersView() {
  const o = useOrders();
  const busy = o.work !== null;

  return (
    <main className={PAGE}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <span className={EYEBROW}>Agência</span>
          <h1 className="mt-1 mb-1.5 font-display text-[clamp(1.75rem,1.2rem_+_1.6vw,2.25rem)] font-semibold leading-[1.15]">Pedidos</h1>
          <p className="max-w-[44rem] text-muted text-[0.9375rem]">Conte o que você precisa. O coordenador divide o pedido em tarefas, os agentes escrevem e conferem, e tudo espera a sua decisão antes de ir para o ar.</p>
        </div>
        <Link className={btn('quiet', 'sm')} href="/aprovacoes">
          Ver em Aprovações
        </Link>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1000px]:grid-cols-[minmax(340px,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-4 min-w-0 min-[1000px]:sticky min-[1000px]:top-3">
          <BriefingForm busy={busy} onSubmit={o.submit} />
          {o.work && <Stages work={o.work} detail={o.detail} />}
          {o.notices.length > 0 && (
            <div className={`${BANNER} bg-warn-wash`} role="status">
              {o.notices.map((n) => (
                <p key={n}>{n}</p>
              ))}
            </div>
          )}
          {o.error && (
            <div className={`${BANNER} bg-danger-wash`} role="alert">
              <p>{o.error}</p>
              <button type="button" className={btn('quiet', 'sm')} onClick={o.clearError}>
                Dispensar
              </button>
            </div>
          )}
        </div>

        <section className="flex flex-col gap-4 min-w-0" aria-label="Pedidos" aria-busy={o.list.status === 'loading'}>
          <h2 className="font-display text-[1.125rem] font-semibold">Seus pedidos</h2>
          {o.list.status === 'loading' && (
            <div className={`${CARD} gap-3`} aria-label="Carregando os pedidos">
              <i className={SKELETON_BAR} />
              <i className={`${SKELETON_BAR} w-[70%]`} />
              <i className={`${SKELETON_BAR} w-[45%]`} />
            </div>
          )}
          {o.list.status === 'error' && (
            <div className={`${CARD} items-start gap-2`} role="alert">
              <h3>Não foi possível ler os pedidos</h3>
              <p className="text-muted text-[0.875rem]">{o.list.message}</p>
              <button type="button" className={btn('primary', 'sm')} onClick={() => void o.reload()}>
                Tentar de novo
              </button>
            </div>
          )}
          {o.list.status === 'ok' && o.list.pedidos.length === 0 && (
            <div className={`${CARD} items-start gap-2`}>
              <h3>Nenhum pedido ainda</h3>
              <p className="text-muted text-[0.875rem]">Escolha um modelo ao lado ou descreva o que você precisa. O primeiro pedido costuma levar menos de um minuto.</p>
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
