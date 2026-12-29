'use client';

import './leads.css';
import { useRef, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY, BTN_PRIMARY_SM, BTN_QUIET, BTN_QUIET_SM, PN_PAGE } from '@/styles/painel';
import { isOpenStage } from '@/lib/leads/lead';
import { LEAD_STAGES, LEAD_STAGE_LABEL, isLeadStage, type LeadStage, type LeadView } from '@/lib/leads/lead-types';
import { formatRate, formatSum, plural } from '@/lib/leads/lead-view';
import LeadCard from './_components/LeadCard';
import LeadPanel from './_components/LeadPanel';
import { useLeads } from './use-leads';

type Panel = { kind: 'novo' } | { kind: 'editar'; id: string };

const STAGE_HINT: Record<LeadStage, string> = {
  novo: 'Acabou de chegar',
  conversando: 'Em conversa',
  proposta: 'Esperando resposta',
  ganho: 'Virou cliente',
  perdido: 'Não deu certo'
};

function Skeleton() {
  return (
    <div className="ld-skeleton" role="status" aria-label="Carregando os leads">
      {LEAD_STAGES.map((s) => (
        <div key={s} className="ld-skeleton-col">
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="ld-stat">
      <dt>{label}</dt>
      <dd data-empty={value === 'Sem dado'}>{value}</dd>
      <span>{hint}</span>
    </div>
  );
}

/** Leads: a ficha de quem entrou em contato, num quadro com uma coluna por estágio. Só o dono cadastra e move (nenhum agente mexe aqui). */
export default function Leads() {
  const l = useLeads();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<LeadStage | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const newButton = useRef<HTMLButtonElement>(null);

  const openPanel = (next: Panel) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPanel(next);
  };
  const closePanel = () => {
    setPanel(null);
    // O painel some do documento: o foco volta para quem o abriu (ou para "Novo lead" se aquele cartão mudou de lugar)
    requestAnimationFrame(() => {
      const target = opener.current && opener.current.isConnected ? opener.current : newButton.current;
      target?.focus();
    });
  };

  const editing: LeadView | undefined = panel?.kind === 'editar' ? l.leads.find((x) => x.id === panel.id) : undefined;
  const filtered = l.funnelFilter !== '' || l.stageFilter !== '';
  const ready = l.state.status === 'ok';
  const firstLead = ready && l.leads.length === 0 && l.funnelFilter === '';
  const visibleStages: readonly LeadStage[] = l.stageFilter ? [l.stageFilter] : LEAD_STAGES;
  const visibleCount = visibleStages.reduce((n, s) => n + l.columns[s].length, 0);
  const open = LEAD_STAGES.filter(isOpenStage).reduce((n, s) => n + l.summary.porEstagio[s], 0);

  const clearFilters = () => {
    l.changeFunnelFilter('');
    l.setStageFilter('');
  };

  return (
    <main className={cn(PN_PAGE, 'ld-page')}>
      <PageHeader
        href="/leads"
        description="A ficha de quem entrou em contato, do primeiro “oi” até fechar. É só um quadro para você se organizar: os agentes não falam com ninguém nem mexem nos estágios."
        actions={
          <button ref={newButton} type="button" className={BTN_PRIMARY} onClick={() => openPanel({ kind: 'novo' })}>
            Novo lead
          </button>
        }
      />

      {l.notice && (
        <div className="ld-banner" data-tone={l.notice.tone} role={l.notice.tone === 'erro' ? 'alert' : 'status'}>
          <p>{l.notice.text}</p>
          <button type="button" className={BTN_QUIET_SM} onClick={l.dismissNotice}>
            Dispensar
          </button>
        </div>
      )}

      {l.state.status === 'loading' && <Skeleton />}

      {l.state.status === 'error' && (
        <div className="ld-empty" role="alert">
          <h2>Não foi possível ler os leads</h2>
          <p>{l.state.message}</p>
          <button type="button" className={BTN_PRIMARY_SM} onClick={l.reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {firstLead && (
        <section className="ld-empty" aria-label="Primeiro lead">
          <h2>Cadastre o seu primeiro lead</h2>
          <p>Quando alguém pedir um orçamento, mandar uma mensagem ou chegar por um funil, anote aqui: nome, contato, de onde veio e o que fazer a seguir. O quadro mostra em que pé cada conversa está e avisa quando uma próxima ação atrasa.</p>
          <button type="button" className={BTN_PRIMARY} onClick={() => openPanel({ kind: 'novo' })}>
            Cadastrar o primeiro lead
          </button>
          <p>Ou deixe que cheguem sozinhos: quem preenche o formulário de um link seu aparece aqui.</p>
          <Link href="/links" className={BTN_QUIET}>
            Criar um link para divulgar
          </Link>
        </section>
      )}

      {ready && !firstLead && (
        <>
          <dl className="ld-summary" aria-label="Resumo dos leads">
            <Stat label="Total de leads" value={String(l.summary.total)} hint={l.funnelFilter ? 'Deste funil' : 'Todos os estágios'} />
            <Stat label="Em negociação" value={plural(open, 'lead', 'leads')} hint={l.summary.emNegociacaoCentavos === null ? 'Sem valores informados' : `${formatSum(l.summary.emNegociacaoCentavos)} em jogo`} />
            <Stat label="Fechou" value={plural(l.summary.porEstagio.ganho, 'lead', 'leads')} hint={l.summary.fechadoCentavos === null ? 'Sem valores informados' : `${formatSum(l.summary.fechadoCentavos)} fechados`} />
            <Stat
              label="Taxa de fechamento"
              value={formatRate(l.summary.taxaDeFechamento)}
              hint={l.summary.taxaDeFechamento === null ? 'Ninguém foi decidido ainda' : `${l.summary.porEstagio.ganho} de ${l.summary.porEstagio.ganho + l.summary.porEstagio.perdido} decididos`}
            />
          </dl>

          <div className="ld-filters" role="group" aria-label="Filtros do quadro">
            <label>
              <span>Funil</span>
              <select value={l.funnelFilter} onChange={(e) => l.changeFunnelFilter(e.target.value)}>
                <option value="">Todos os funis</option>
                {l.funnels.status === 'ok' &&
                  l.funnels.funis.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.titulo}
                    </option>
                  ))}
                {l.funnelFilter && !l.funnelTitles.has(l.funnelFilter) && <option value={l.funnelFilter}>Funil escolhido</option>}
              </select>
            </label>
            <label>
              <span>Estágio</span>
              <select value={l.stageFilter} onChange={(e) => l.setStageFilter(isLeadStage(e.target.value) ? e.target.value : '')}>
                <option value="">Todos os estágios</option>
                {LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STAGE_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            {filtered && (
              <button type="button" className={BTN_QUIET_SM} onClick={clearFilters}>
                Limpar filtros
              </button>
            )}
            {l.funnels.status === 'error' && <span className="ld-hint">Não foi possível ler os funis, então o filtro por funil está incompleto.</span>}
          </div>

          {filtered && visibleCount === 0 && l.summary.total === 0 && (
            <section className="ld-empty" aria-label="Nenhum lead neste filtro">
              <h2>Nenhum lead neste funil</h2>
              <p>Quando alguém chegar por ele, cadastre o lead e escolha o funil e a peça de origem.</p>
              <button type="button" className={BTN_QUIET_SM} onClick={clearFilters}>
                Limpar filtros
              </button>
            </section>
          )}

          <div className="ld-board" data-single={l.stageFilter !== ''} hidden={l.summary.total === 0 && filtered}>
            {visibleStages.map((stage) => {
              const cards = l.columns[stage];
              const heading = `ld-col-${stage}`;
              return (
                <section
                  key={stage}
                  className="ld-col"
                  data-stage={stage}
                  data-over={overStage === stage && dragId !== null}
                  aria-labelledby={heading}
                  onDragOver={(e) => {
                    if (dragId === null) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setOverStage(stage);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage((s) => (s === stage ? null : s));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = dragId ?? e.dataTransfer.getData('text/plain');
                    setDragId(null);
                    setOverStage(null);
                    if (id) void l.move(id, stage);
                  }}
                >
                  <header className="ld-col-head">
                    <h2 id={heading}>{LEAD_STAGE_LABEL[stage]}</h2>
                    <span className="ld-count" aria-label={plural(cards.length, 'lead', 'leads')}>
                      {cards.length}
                    </span>
                    <span className="ld-col-hint">{STAGE_HINT[stage]}</span>
                  </header>
                  {cards.length === 0 ? (
                    <p className="ld-col-empty">{dragId ? 'Solte aqui' : 'Nenhum lead'}</p>
                  ) : (
                    <ul className="ld-cards">
                      {cards.map((lead) => (
                        <LeadCard
                          key={lead.id}
                          lead={lead}
                          hoje={l.hoje}
                          funnelTitle={lead.funnelId ? (l.funnelTitles.get(lead.funnelId) ?? null) : null}
                          busy={l.pending.includes(lead.id)}
                          dragging={dragId === lead.id}
                          onOpen={() => openPanel({ kind: 'editar', id: lead.id })}
                          onMove={(s) => void l.move(lead.id, s)}
                          onDragStart={() => setDragId(lead.id)}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverStage(null);
                          }}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {panel && (panel.kind === 'novo' || editing) && (
        <LeadPanel key={panel.kind === 'editar' ? panel.id : 'novo'} lead={editing} funnels={l.funnels} onReloadFunnels={l.loadFunnels} onClose={closePanel} onCreate={l.create} onEdit={l.edit} onRemove={l.remove} onSaved={l.place} />
      )}
    </main>
  );
}
