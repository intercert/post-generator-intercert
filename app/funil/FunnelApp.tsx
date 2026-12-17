'use client';

import './funil.css';
import { FUNNEL_STAGES, FUNNEL_STAGE_HINT, FUNNEL_STAGE_LABEL } from '@/lib/agents/funnel-types';
import BriefForm from './BriefForm';
import FunnelBoard from './FunnelBoard';
import FunnelList from './FunnelList';
import { ICON_PLUS } from './icons';
import { useFunnels } from './use-funnels';

function Skeleton({ label }: { label: string }) {
  return (
    <div className="fn-card fn-skeleton" role="status" aria-label={label}>
      <i />
      <i />
      <i />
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
    <main className="pn-page fn-page">
      <header className="fn-head">
        <div>
          <span className="pn-eyebrow">Agência</span>
          <h1>Funil</h1>
          <p>O Arquiteto de funil desenha a jornada do cliente, da descoberta à volta para comprar de novo, e sugere as peças de cada etapa. Você aprova, e só então as peças vão para a agência.</p>
        </div>
        {!first && f.list.status === 'ok' && (
          <button type="button" className="btn btn-primary" disabled={f.creating || showForm} onClick={() => f.select({ kind: 'novo' })}>
            {ICON_PLUS}
            Novo funil
          </button>
        )}
      </header>

      <div className="fn-layout" data-alone={!hasSide}>
        {hasSide && (
          <aside className="fn-side">
            <FunnelList funis={funis} openId={openId} onOpen={(id) => f.select({ kind: 'funil', id })} />
          </aside>
        )}

        <div className="fn-main" aria-busy={f.list.status === 'loading' || f.detailLoading || f.creating}>
          {f.list.status === 'loading' && <Skeleton label="Carregando os funis" />}

          {f.list.status === 'error' && (
            <div className="fn-card fn-empty" role="alert">
              <h2>Não foi possível ler os funis</h2>
              <p>{f.list.message}</p>
              <button type="button" className="btn btn-primary btn-small" onClick={() => void f.reloadList()}>
                Tentar de novo
              </button>
            </div>
          )}

          {first && (
            <section className="fn-card fn-intro" aria-label="Como funciona um funil">
              <h2>Seu primeiro funil</h2>
              <p>Um funil leva quem não conhece a empresa até virar cliente e continuar por perto. São quatro etapas, cada uma com um objetivo, uma mensagem e um jeito de medir.</p>
              <ol className="fn-intro-steps">
                {FUNNEL_STAGES.map((s, i) => (
                  <li key={s} style={{ ['--fn-step' as string]: i }}>
                    <strong>{FUNNEL_STAGE_LABEL[s]}</strong>
                    <span>{FUNNEL_STAGE_HINT[s]}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(showForm || first) && <BriefForm creating={f.creating} error={f.createError} hasFunnels={!first} onSubmit={f.create} onCancel={() => f.select(funis.length > 0 ? { kind: 'funil', id: funis[0].id } : { kind: 'novo' })} />}

          {openId && f.detailLoading && <Skeleton label="Abrindo o funil" />}

          {openId && f.detailMessage && (
            <div className="fn-card fn-empty" role="alert">
              <h2>Não foi possível abrir o funil</h2>
              <p>{f.detailMessage}</p>
              <button type="button" className="btn btn-primary btn-small" onClick={f.retryDetail}>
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
