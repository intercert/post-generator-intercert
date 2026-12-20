'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';
import { CARD, EYEBROW, HINT, PAGE, btn } from '@/app/_agencia/ui';
import { TOUCH } from '@/app/estrategia/touch';
import type { ResearchListItem } from '@/lib/research/types';
import { listLine, toListItem } from '@/lib/research/view';
import ResearchForm from './ResearchForm';
import ResearchReport from './ResearchReport';
import { useResearches } from './use-researches';

const H2 = 'font-display text-[1.25rem] font-semibold';
const BAR = 'h-3.5 rounded-[7px] bg-surface-variant animate-pulse motion-reduce:animate-none';

function Skeleton({ label }: { label: string }) {
  return (
    <div className={`${CARD} gap-3`} role="status" aria-label={label}>
      <i className={BAR} />
      <i className={`${BAR} w-[70%]`} />
      <i className={`${BAR} w-[45%]`} />
    </div>
  );
}

function ErrorCard({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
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

/** Confirmação antes de excluir uma pesquisa. */
function DeleteDialog({ item, onClose, onConfirm }: { item: ResearchListItem; onClose: () => void; onConfirm: () => Promise<string | null> }) {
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
      title="Excluir a pesquisa?"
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
      <p className="[overflow-wrap:anywhere]">A pesquisa “{item.titulo}” será apagada de vez. Não dá para desfazer.</p>
      {error && (
        <p className="text-danger text-[0.875rem]" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

/** Pesquisa de mercado: o dono diz o que quer saber e a IA pesquisa na web. */
export default function ResearchApp() {
  const s = useResearches();
  const [deleting, setDeleting] = useState<ResearchListItem | null>(null);
  const itens = s.list.status === 'ok' ? s.list.itens : [];
  const empty = s.list.status === 'ok' && itens.length === 0;
  const showForm = s.creating || (s.openId === null && s.list.status !== 'loading');
  const { pesquisa } = s;

  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <span className={EYEBROW}>Planejar</span>
          <h1 className="mt-1 mb-1.5 font-display text-[clamp(1.75rem,1.2rem_+_1.6vw,2.25rem)] font-semibold leading-[1.15]">Pesquisa de mercado</h1>
          <p className="max-w-[46rem] text-muted text-[0.9375rem]">Diga o que quer saber e a IA pesquisa na web: mercado, concorrentes, oportunidades e ideias, com as fontes.</p>
        </div>
        {!showForm && s.list.status !== 'loading' && (
          <button type="button" className={btn('primary')} onClick={() => s.open(null)}>
            Nova pesquisa
          </button>
        )}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1000px]:data-[alone=false]:grid-cols-[minmax(250px,3fr)_minmax(0,9fr)]" data-alone={itens.length === 0}>
        {itens.length > 0 && (
          // No celular a lista vem depois do conteúdo, para a pesquisa aberta não ficar lá embaixo
          <nav className="flex flex-col gap-2.5 min-w-0 max-[999px]:order-last" aria-label="Pesquisas salvas">
            <h2 className="font-display text-[1.0625rem] font-semibold">Pesquisas salvas</h2>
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
          {s.list.status === 'loading' && !s.openId && !s.creating && <Skeleton label="Carregando as pesquisas" />}
          {s.list.status === 'error' && <ErrorCard title="Não foi possível ler as pesquisas" message={s.list.message} onRetry={() => void s.reloadList()} />}

          {showForm && (
            <>
              {empty && !s.creating && <p className={HINT}>Você ainda não tem pesquisas salvas. Comece pela primeira.</p>}
              <ResearchForm creating={s.creating} error={s.createError} canCancel={itens.length > 0} onSubmit={(request) => void s.create(request)} onCancel={() => s.open(itens[0]?.id ?? null)} />
            </>
          )}

          {!showForm && s.openId && !pesquisa && !s.detailMessage && <Skeleton label="Abrindo a pesquisa" />}
          {!showForm && s.detailMessage && <ErrorCard title="Não foi possível abrir a pesquisa" message={s.detailMessage} onRetry={s.retryDetail} />}
          {!showForm && pesquisa && <ResearchReport key={pesquisa.id} pesquisa={pesquisa} onDelete={() => setDeleting(toListItem(pesquisa))} />}
        </div>
      </div>

      {deleting && <DeleteDialog item={deleting} onClose={() => setDeleting(null)} onConfirm={() => s.remove(deleting.id)} />}
    </main>
  );
}
