'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { CrmLeadAvatar, CrmLeadStatus } from '@/components/ui/CrmLeadMark';
import PageHeader from '@/components/ui/PageHeader';
import { useCrmLeads } from '@/hooks/use-crm-leads';
import type { CrmLead } from '@/lib/leads/crm-lista';
import { ageLabel, filterCrm, formatDate, formatPhone, newestFirst, paginate, summarizeCrm, type CrmSituation } from '@/lib/leads/crm-lista-view';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET, BTN_QUIET_SM, INPUT, PN_PAGE, PN_TAB, PN_TABS } from '@/styles/painel';

const BOX = 'flex max-w-[44rem] flex-col items-start gap-3 rounded-(--radius-card) border border-dashed border-line-strong bg-surface p-6';

const SITUATIONS: { value: CrmSituation; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'ganhos', label: 'Ganhos' },
  { value: 'nao-ganhos', label: 'Não ganhos' }
];

// Voltar do detalhe mantém a busca e a página
let lastSearch: { query: string; situation: CrmSituation; page: number } = { query: '', situation: 'todos', page: 1 };

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-(--radius-card) border border-line bg-surface px-5 py-4">
      <dt className="text-[0.75rem] font-medium text-muted">{label}</dt>
      <dd className="m-0 font-display text-[1.75rem] font-semibold leading-tight">{value}</dd>
    </div>
  );
}

function Row({ lead, now }: { lead: CrmLead; now: Date }) {
  const age = ageLabel(lead.created_at, now);
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/leads-crm/${encodeURIComponent(lead.idleads)}`} className="flex items-center gap-4 px-4 py-3.5 text-ink no-underline [transition:background-color_120ms] hover:bg-surface-high sm:px-5">
        <CrmLeadAvatar lead={lead} />
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="truncate font-semibold">{lead.nome ?? 'Sem nome'}</strong>
          <span className="truncate text-[0.8125rem] text-muted">{[formatPhone(lead.telefone), lead.email].filter(Boolean).join(' · ') || 'Sem contato'}</span>
        </span>
        <span className="hidden w-44 flex-col min-[760px]:flex">
          <span className="truncate text-[0.875rem]">{lead.nome_usuario ?? '—'}</span>
          <span className="text-[0.75rem] text-muted">Responsável</span>
        </span>
        <span className="hidden w-28 flex-col min-[900px]:flex">
          <span className="text-[0.875rem]">{formatDate(lead.created_at)}</span>
          {age && <span className="text-[0.75rem] text-muted">{age}</span>}
        </span>
        <span className="flex w-24 justify-end">
          <CrmLeadStatus lead={lead} />
        </span>
        <span aria-hidden="true" className="text-[1.25rem] text-muted">
          ›
        </span>
      </Link>
    </li>
  );
}

export default function LeadsCrm() {
  const { state, reload } = useCrmLeads();
  const now = new Date();
  const leads = state.status === 'ok' ? newestFirst(state.leads) : [];
  const summary = summarizeCrm(leads, now);
  const [search, setSearch] = useState(() => lastSearch);
  const change = (next: Partial<typeof lastSearch>) => {
    // Mudou a busca ou o filtro: volta para a primeira página
    lastSearch = { ...search, page: 1, ...next };
    setSearch(lastSearch);
  };
  const shown = filterCrm(leads, search.query, search.situation);
  const page = paginate(shown, search.page);
  const top = useRef<HTMLDivElement>(null);
  const goTo = (next: number) => {
    change({ page: next });
    top.current?.scrollIntoView({ block: 'start' });
  };
  const searching = search.query.trim() !== '' || search.situation !== 'todos';

  return (
    <main className={PN_PAGE}>
      <PageHeader
        href="/leads-crm"
        description="A lista do CRM, só para consulta, a mesma para todas as empresas do painel. Abra um lead para ver os detalhes."
        actions={
          <button type="button" className={BTN_QUIET} onClick={reload} disabled={state.status === 'loading'}>
            Atualizar
          </button>
        }
      />

      {state.status === 'loading' && (
        <p className="m-0 text-muted" role="status">
          Lendo os leads do CRM…
        </p>
      )}

      {state.status === 'error' && (
        <div className={BOX} role="alert">
          <h2 className="m-0 font-display text-[1.25rem] font-semibold">Não foi possível ler os leads do CRM</h2>
          <p className="m-0 text-muted">{state.message}</p>
          <button type="button" className={BTN_PRIMARY_SM} onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {state.status === 'ok' && leads.length === 0 && (
        <div className={BOX}>
          <h2 className="m-0 font-display text-[1.25rem] font-semibold">Nenhum lead no CRM</h2>
          <p className="m-0 text-muted">Quando houver um lead com responsável no CRM, ele aparece aqui.</p>
        </div>
      )}

      {leads.length > 0 && (
        <>
          <dl className="m-0 grid grid-cols-2 gap-3 min-[900px]:grid-cols-4" aria-label="Resumo dos leads do CRM">
            <Stat label="Total de leads" value={summary.total} />
            <Stat label="Entraram nos últimos 7 dias" value={summary.ultimos7Dias} />
            <Stat label="Ganhos" value={summary.ganhos} />
            <Stat label="Não ganhos" value={summary.naoGanhos} />
          </dl>
          <div ref={top} className="flex scroll-mt-24 flex-wrap items-center gap-3">
            <input type="search" className={cn(INPUT, 'min-w-0 flex-1 basis-64')} value={search.query} onChange={(e) => change({ query: e.target.value })} placeholder="Buscar por nome, telefone, e-mail ou responsável" aria-label="Buscar leads do CRM" />
            <div className={PN_TABS} role="group" aria-label="Filtrar pela situação">
              {SITUATIONS.map((s) => (
                <button key={s.value} type="button" className={cn(PN_TAB, 'aria-pressed:bg-accent aria-pressed:text-on-accent')} aria-pressed={search.situation === s.value} onClick={() => change({ situation: s.value })}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <p className="m-0 text-[0.8125rem] text-muted" role="status">
            {shown.length === 0 ? `0 de ${leads.length} leads` : `Mostrando ${page.first} a ${page.last} de ${shown.length} ${shown.length === 1 ? 'lead' : 'leads'}${searching ? ` (${leads.length} no total)` : ''}`}
          </p>

          {shown.length === 0 ? (
            <div className={BOX}>
              <h2 className="m-0 font-display text-[1.25rem] font-semibold">Nenhum lead encontrado</h2>
              <p className="m-0 text-muted">Tente outro nome, telefone ou e-mail.</p>
              <button type="button" className={BTN_QUIET_SM} onClick={() => change({ query: '', situation: 'todos' })}>
                Limpar busca
              </button>
            </div>
          ) : (
            <ul className="m-0 list-none overflow-hidden rounded-(--radius-card) border border-line bg-surface p-0" aria-label="Leads do CRM">
              {page.items.map((lead) => (
                <Row key={lead.idleads} lead={lead} now={now} />
              ))}
            </ul>
          )}

          {page.pages > 1 && (
            <nav className="flex flex-wrap items-center justify-center gap-3" aria-label="Páginas da lista">
              <button type="button" className={BTN_QUIET_SM} onClick={() => goTo(page.page - 1)} disabled={page.page === 1}>
                ‹ Anterior
              </button>
              <span className="text-[0.875rem] text-muted">
                Página {page.page} de {page.pages}
              </span>
              <button type="button" className={BTN_QUIET_SM} onClick={() => goTo(page.page + 1)} disabled={page.page === page.pages}>
                Próxima ›
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
