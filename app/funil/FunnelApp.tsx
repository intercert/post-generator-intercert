'use client';

import './funil.css';
import { FUNNEL_STAGES, FUNNEL_STAGE_HINT, FUNNEL_STAGE_LABEL } from '@/lib/agents/funnel-types';
import { EYEBROW, PAGE, btn } from '@/app/_agencia/ui';
import BriefForm from './BriefForm';
import FunnelBoard from './FunnelBoard';
import FunnelList from './FunnelList';
import { ICON_PLUS } from './icons';
import { CARD, H2, SKELETON_BAR } from './ui';
import { useFunnels } from './use-funnels';

function Skeleton({ label }: { label: string }) {
  return (
    <div className={`${CARD} gap-3`} role="status" aria-label={label}>
      <i className={SKELETON_BAR} />
      <i className={`${SKELETON_BAR} w-[70%]`} />
      <i className={`${SKELETON_BAR} w-[45%]`} />
    </div>
  );
}

/** Fazedor de funil: a lista, o briefing e o funil aberto com as peças de cada etapa. */
export default function FunnelApp() {
  const f = useFunnels();
  const funis = f.list.status === 'ok' ? f.list.funis : [];
  const openId = f.selection?.kind === 'funil' ? f.selection.id : null;
  // Primeiro funil da empresa: sem lista ao lado, com a explicação e o formulário
  const first = f.list.status === 'ok' && funis.length === 0 && openId === null;
  const showForm = f.selection?.kind === 'novo';
  const hasSide = f.list.status === 'ok' && funis.length > 0;

  return (
    <main className={PAGE}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <span className={EYEBROW}>Agência</span>
          <h1 className="mt-1 mb-1.5 font-display text-[clamp(1.75rem,1.2rem_+_1.6vw,2.25rem)] font-semibold leading-[1.15]">Funil</h1>
          <p className="max-w-[46rem] text-muted text-[0.9375rem]">O Arquiteto de funil desenha a jornada do cliente, da descoberta à volta para comprar de novo, e sugere as peças de cada etapa. Você aprova, e só então as peças vão para a agência.</p>
        </div>
        {!first && f.list.status === 'ok' && (
          <button type="button" className={btn('primary')} disabled={f.creating || showForm} onClick={() => f.select({ kind: 'novo' })}>
            {ICON_PLUS}
            Novo funil
          </button>
        )}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1000px]:data-[alone=false]:grid-cols-[minmax(250px,3fr)_minmax(0,9fr)]" data-alone={!hasSide}>
        {hasSide && (
          <aside className="min-[1000px]:sticky min-[1000px]:top-3">
            <FunnelList funis={funis} openId={openId} onOpen={(id) => f.select({ kind: 'funil', id })} />
          </aside>
        )}

        <div className="flex flex-col gap-4 min-w-0" aria-busy={f.list.status === 'loading' || f.detailLoading || f.creating}>
          {f.list.status === 'loading' && <Skeleton label="Carregando os funis" />}

          {f.list.status === 'error' && (
            <div className={`${CARD} items-start gap-2`} role="alert">
              <h2 className={H2}>Não foi possível ler os funis</h2>
              <p className="text-muted text-[0.875rem]">{f.list.message}</p>
              <button type="button" className={btn('primary', 'sm')} onClick={() => void f.reloadList()}>
                Tentar de novo
              </button>
            </div>
          )}

          {first && (
            <section className={`${CARD} gap-3.5 max-w-[52rem]`} aria-label="Como funciona um funil">
              <h2 className={H2}>Seu primeiro funil</h2>
              <p>Um funil leva quem não conhece a empresa até virar cliente e continuar por perto. São quatro etapas, cada uma com um objetivo, uma mensagem e um jeito de medir.</p>
              <ol className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5 m-0 p-0 list-none">
                {FUNNEL_STAGES.map((s, i) => (
                  <li
                    key={s}
                    className="flex flex-col gap-1 px-3.5 py-3 rounded-(--radius-control) bg-[color-mix(in_srgb,var(--accent)_calc(5%_+_var(--fn-step)_*_4%),var(--surface-high))] text-[0.8125rem]"
                    style={{ ['--fn-step' as string]: i }}
                  >
                    <strong className="text-[0.9375rem]">{FUNNEL_STAGE_LABEL[s]}</strong>
                    <span className="text-muted">{FUNNEL_STAGE_HINT[s]}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(showForm || first) && <BriefForm creating={f.creating} error={f.createError} hasFunnels={!first} onSubmit={f.create} onCancel={() => f.select(funis.length > 0 ? { kind: 'funil', id: funis[0].id } : { kind: 'novo' })} />}

          {openId && f.detailLoading && <Skeleton label="Abrindo o funil" />}

          {openId && f.detailMessage && (
            <div className={`${CARD} items-start gap-2`} role="alert">
              <h2 className={H2}>Não foi possível abrir o funil</h2>
              <p className="text-muted text-[0.875rem]">{f.detailMessage}</p>
              <button type="button" className={btn('primary', 'sm')} onClick={f.retryDetail}>
                Tentar de novo
              </button>
            </div>
          )}

          {openId && f.funil && (
            <FunnelBoard
              funil={f.funil}
              sending={f.sending}
              writing={f.writing}
              archiving={f.archiving}
              notice={f.notice}
              onDismissNotice={f.dismissNotice}
              onSend={(etapa) => void f.send(etapa)}
              onWrite={(id) => void f.writeText(id)}
              onSave={f.savePiece}
              onArchive={() => void f.archive()}
            />
          )}
        </div>
      </div>
    </main>
  );
}
