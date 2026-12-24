'use client';

import '@/styles/pedidos.css';
import Link from 'next/link';
import BriefingForm from '../BriefingForm';
import RequestCard from '../RequestCard';
import Stages from '../Stages';
import { btn } from '@/styles/agencia';
import { BANNER, CARD, SKELETON_BAR } from '@/styles/pedidos';
import { useOrders } from '../../use-orders';
import type { OrderModeProps } from './types';

/** "Pedir à equipe": o pedido novo, os pedidos salvos com o andamento por agente e o rascunho de cada tarefa. */
export default function OrderMode({ draft, formato, onTema, onObjetivo, onFormato, onSent }: OrderModeProps) {
  const o = useOrders();
  const busy = o.work !== null;

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1000px]:grid-cols-[minmax(340px,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-4 min-w-0 min-[1000px]:sticky min-[1000px]:top-3">
          <BriefingForm
            busy={busy}
            tema={draft.tema ?? ''}
            objetivo={draft.objetivo ?? ''}
            formato={formato}
            onTema={onTema}
            onObjetivo={onObjetivo}
            onFormato={onFormato}
            onSubmit={async (briefing) => {
              const sent = draft;
              const ok = await o.submit(briefing);
              if (ok) {
                onSent(sent);
                onFormato('');
              }
              return ok;
            }}
          />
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[1.125rem] font-semibold">Seus pedidos</h2>
            <Link className={btn('quiet', 'sm')} href="/aprovacoes">
              Ver em Aprovações
            </Link>
          </div>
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
    </>
  );
}
