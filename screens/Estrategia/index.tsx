'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import AdPlan from '@/components/ui/AdPlan';
import { briefOfStrategy } from '@/lib/ad-plan/brief';
import { CARD, CHIP, EYEBROW, HINT, btn } from '@/styles/agencia';
import { funnelHref } from '@/lib/handoff/planning';
import type { StrategyListItem } from '@/lib/strategy/types';
import { listLine, selectedIndex, toListItem } from '@/lib/strategy/view';
import BriefForm from '@/screens/Estrategia/_components/BriefForm';
import LayerDetail from '@/screens/Estrategia/_components/LayerDetail';
import StrategyFunnel from '@/screens/Estrategia/_components/StrategyFunnel';
import { useStrategies } from '@/screens/Estrategia/use-strategies';
import type { SkeletonProps, ErrorCardProps, BoardProps, DeleteDialogProps, StrategyPanelProps } from './types';

const H2 = 'font-display text-[1.25rem] font-semibold';
const BAR = 'h-3.5 rounded-[7px] bg-surface-variant animate-pulse motion-reduce:animate-none';

function Skeleton({ label }: SkeletonProps) {
  return (
    <div className={`${CARD} gap-3`} role="status" aria-label={label}>
      <i className={BAR} />
      <i className={`${BAR} w-[70%]`} />
      <i className={`${BAR} w-[45%]`} />
    </div>
  );
}

function ErrorCard({ title, message, onRetry }: ErrorCardProps) {
  return (
    <div className={`${CARD} items-start gap-2`} role="alert">
      <h2 className={H2}>{title}</h2>
      <p className="text-muted text-[0.875rem]">{message}</p>
      <button type="button" className={btn('primary', 'sm')} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}

/** A estratégia aberta: resumo, prioridade, avisos, o funil e a camada escolhida (a primeira, de início). */
function Board({ estrategia, onDelete }: BoardProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = selectedIndex(picked, estrategia.camadas.length);
  const layer = selected === null ? undefined : estrategia.camadas[selected];

  return (
    <div className="flex flex-col gap-4 min-w-0 [overflow-wrap:anywhere]">
      <section className={`${CARD} gap-3`} aria-label="Resumo da estratégia">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-60">
            <h2 className={H2}>{estrategia.titulo}</h2>
            <p className="mt-1 text-[0.9375rem]">{estrategia.resumo}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a className={btn('primary', 'sm')} href="#plano-de-anuncios">
              Plano de anúncios
            </a>
            <Link className={btn('quiet', 'sm')} href={funnelHref(estrategia)}>
              Montar as peças do funil
            </Link>
            <button type="button" className={btn('danger', 'sm')} onClick={onDelete}>
              Excluir
            </button>
          </div>
        </div>
        {estrategia.origem === 'modelo' && <span className={`${CHIP} self-start bg-warn-wash text-warn-text`}>Plano padrão: a IA falhou</span>}
        <div className="px-4 py-3 border border-accent rounded-(--radius-control) bg-accent-wash">
          <span className={EYEBROW}>Comece por aqui</span>
          <p className="mt-1 text-[0.9375rem]">{estrategia.prioridade}</p>
        </div>
        <p className={HINT}>Métrica principal: {estrategia.metricaChave}</p>
        {estrategia.avisos.length > 0 && (
          <div className="px-4 py-3 border border-warn rounded-(--radius-control) bg-warn-wash" role="note" aria-label="Avisos">
            <strong className="text-[0.875rem]">Avisos</strong>
            <ul className="mt-1 mb-0 pl-5 list-disc text-[0.875rem]">
              {estrategia.avisos.map((aviso, i) => (
                <li key={i}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={`${CARD} gap-3`} aria-label="Funil">
        <p className={HINT}>Escolha uma camada para ver o que fazer nela.</p>
        <StrategyFunnel estrategia={estrategia} selected={selected} onSelect={setPicked} />
      </section>

      {/* A chave troca os botões Copiar junto com a camada */}
      {layer && selected !== null && <LayerDetail key={selected} estrategia={estrategia} layer={layer} position={selected + 1} />}

      <span id="plano-de-anuncios" className="-mb-4 scroll-mt-4" />
      <AdPlan origem="estrategia" origemId={estrategia.id} brief={briefOfStrategy(estrategia)} />
    </div>
  );
}

/** Confirmação antes de excluir uma estratégia. */
function DeleteDialog({ item, onClose, onConfirm }: DeleteDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    const message = await onConfirm();
    if (message === null) onClose();
    else {
      setError(message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Excluir a estratégia?"
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={btn('danger', 'sm')} disabled={busy} onClick={() => void confirm()}>
            {busy ? 'Excluindo…' : 'Excluir'}
          </button>
        </>
      }
    >
      <p className="[overflow-wrap:anywhere]">A estratégia “{item.titulo}” será excluída de vez. Não dá para desfazer.</p>
      {error && (
        <p className="text-danger text-[0.875rem]" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

/** Estratégia comercial: o dono diz a intenção e a IA monta um funil de vendas em camadas. */
export default function StrategyPanel({ onShow }: StrategyPanelProps) {
  const s = useStrategies();
  const [deleting, setDeleting] = useState<StrategyListItem | null>(null);
  const itens = s.list.status === 'ok' ? s.list.itens : [];
  const empty = s.list.status === 'ok' && itens.length === 0;
  const showForm = s.creating || (s.openId === null && s.list.status !== 'loading');
  const { estrategia, openId } = s;

  // O caminho da Campanha precisa saber qual estratégia está na tela
  useEffect(() => onShow(openId ?? ''), [openId, onShow]);

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {!showForm && s.list.status !== 'loading' && (
        <div className="flex justify-end">
          <button type="button" className={btn('quiet', 'sm')} onClick={() => s.open(null)}>
            Nova estratégia com detalhes
          </button>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1000px]:data-[alone=false]:grid-cols-[minmax(250px,3fr)_minmax(0,9fr)]" data-alone={itens.length === 0}>
        {itens.length > 0 && (
          // No celular a lista vem depois do conteúdo, para a estratégia aberta não ficar lá embaixo
          <nav className="flex flex-col gap-2.5 min-w-0 max-[999px]:order-last" aria-label="Estratégias salvas">
            <h2 className="font-display text-[1.0625rem] font-semibold">Estratégias salvas</h2>
            <ul className="flex flex-col gap-2 m-0 p-0 list-none">
              {itens.map((item) => (
                <li key={item.id} className="flex items-stretch gap-1.5">
                  <button
                    type="button"
                    className="flex flex-1 flex-col items-start gap-1 min-w-0 px-3.5 py-3 border border-line rounded-(--radius-control) bg-surface text-ink text-left cursor-pointer hover:border-line-strong aria-[current=true]:border-accent aria-[current=true]:bg-accent-wash disabled:cursor-not-allowed disabled:opacity-50"
                    aria-current={s.openId === item.id ? 'true' : undefined}
                    disabled={s.creating}
                    onClick={() => {
                      s.open(item.id);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    <span className="text-[0.9375rem] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{item.titulo}</span>
                    <span className="text-muted text-[0.75rem]">{listLine(item)}</span>
                  </button>
                  <button
                    type="button"
                    className="grid flex-none place-items-center w-11 border border-line rounded-(--radius-control) bg-surface text-muted cursor-pointer hover:border-danger hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={`Excluir ${item.titulo}`}
                    disabled={s.creating}
                    onClick={() => setDeleting(item)}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="flex flex-col gap-4 min-w-0">
          {s.list.status === 'loading' && !s.openId && !s.creating && <Skeleton label="Carregando as estratégias" />}
          {s.list.status === 'error' && <ErrorCard title="Não foi possível ler as estratégias" message={s.list.message} onRetry={() => void s.reloadList()} />}

          {showForm && (
            <>
              {empty && !s.creating && <p className={HINT}>Você ainda não tem estratégias salvas. Comece pela primeira.</p>}
              <BriefForm creating={s.creating} error={s.createError} canCancel={itens.length > 0} onSubmit={(brief) => void s.create(brief)} onCancel={() => s.open(itens[0]?.id ?? null)} />
            </>
          )}

          {!showForm && s.openId && !estrategia && !s.detailMessage && <Skeleton label="Abrindo a estratégia" />}
          {!showForm && s.detailMessage && <ErrorCard title="Não foi possível abrir a estratégia" message={s.detailMessage} onRetry={s.retryDetail} />}
          {!showForm && estrategia && <Board key={estrategia.id} estrategia={estrategia} onDelete={() => setDeleting(toListItem(estrategia))} />}
        </div>
      </div>

      {deleting && <DeleteDialog item={deleting} onClose={() => setDeleting(null)} onConfirm={() => s.remove(deleting.id)} />}
    </div>
  );
}
