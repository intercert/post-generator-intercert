'use client';

import Link from 'next/link';
import { Suspense, use, type ReactNode } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { CrmLeadAvatar, CrmLeadStatus } from '@/components/ui/CrmLeadMark';
import { useCrmLeads } from '@/hooks/use-crm-leads';
import type { CrmLead } from '@/lib/leads/crm-lista';
import { ageLabel, formatDateTime, formatPhone, isWon, mailHref, telHref, whatsappHref } from '@/lib/leads/crm-lista-view';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY, BTN_PRIMARY_SM, BTN_QUIET, PN_PAGE } from '@/styles/painel';
import type { LeadCrmProps } from './types';

const CARD = 'flex min-w-0 flex-col gap-4 rounded-(--radius-card) border border-line bg-surface p-5';
const TITLE = 'm-0 font-display text-[1.0625rem] font-semibold';

function Field({ label, value, copy }: { label: string; value: string | undefined; copy?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <dt className="text-[0.75rem] text-muted">{label}</dt>
        <dd className="m-0 break-words">{value ?? <span className="text-muted">Não informado</span>}</dd>
      </div>
      {copy && value && <CopyButton text={value} label={label.toLowerCase()} />}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={CARD} aria-label={title}>
      <h2 className={TITLE}>{title}</h2>
      {children}
    </section>
  );
}

function Note({ value, empty }: { value: string | undefined; empty: string }) {
  return value ? <p className="m-0 whitespace-pre-wrap break-words">{value}</p> : <p className="m-0 text-muted">{empty}</p>;
}

function Detail({ lead }: { lead: CrmLead }) {
  const whatsapp = whatsappHref(lead.telefone);
  const tel = telHref(lead.telefone);
  const mail = mailHref(lead.email);
  const age = ageLabel(lead.created_at, new Date());

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-(--radius-card) border border-line bg-surface p-5">
        <CrmLeadAvatar lead={lead} size="lg" />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="m-0 break-words font-display text-[clamp(1.5rem,1.1rem_+_1.4vw,2rem)] font-semibold leading-tight">{lead.nome ?? 'Sem nome'}</h1>
          <p className="mt-1.5 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem] text-muted">
            <CrmLeadStatus lead={lead} />
            {age && <span>Entrou {age}</span>}
            {lead.nome_usuario && <span>Com {lead.nome_usuario}</span>}
          </p>
        </div>
        {(whatsapp || tel || mail) && (
          <div className="flex flex-wrap gap-2">
            {whatsapp && (
              <a className={BTN_PRIMARY} href={whatsapp} target="_blank" rel="noopener noreferrer">
                Chamar no WhatsApp
              </a>
            )}
            {tel && (
              <a className={BTN_QUIET} href={tel}>
                Ligar
              </a>
            )}
            {mail && (
              <a className={BTN_QUIET} href={mail}>
                Enviar e-mail
              </a>
            )}
          </div>
        )}
      </header>

      <div className="grid gap-3 min-[860px]:grid-cols-2">
        <Card title="Contato">
          <dl className="m-0 flex flex-col gap-4">
            <Field label="Telefone" value={formatPhone(lead.telefone)} copy />
            <Field label="E-mail" value={lead.email} copy />
          </dl>
        </Card>
        <Card title="Atendimento">
          <dl className="m-0 grid grid-cols-2 gap-4">
            <Field label="Responsável" value={lead.nome_usuario} />
            <Field label="Situação" value={isWon(lead) ? 'Ganho' : 'Não ganho'} />
            <Field label="Entrada" value={lead.created_at ? formatDateTime(lead.created_at) : undefined} />
          </dl>
        </Card>
        <Card title="Interesses">
          <Note value={lead.interesses} empty="Nenhum interesse anotado no CRM." />
        </Card>
        <Card title="Anotações">
          <Note value={lead.anotacoes} empty="Nenhuma anotação no CRM." />
        </Card>
      </div>

      <p className="m-0 text-[0.8125rem] text-muted">
        No CRM: lead {lead.idleads}
        {lead.id_cliente && ` · cliente ${lead.id_cliente}`}
        {lead.id_origem && ` · origem ${lead.id_origem}`}. Para mudar qualquer dado, edite no CRM.
      </p>
    </>
  );
}

function Loaded({ params }: LeadCrmProps) {
  const { id } = use(params);
  const { state, reload } = useCrmLeads();

  if (state.status === 'loading') {
    return (
      <p className="m-0 text-muted" role="status">
        Lendo o lead no CRM…
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <div className={CARD} role="alert">
        <h1 className={TITLE}>Não foi possível ler o lead no CRM</h1>
        <p className="m-0 text-muted">{state.message}</p>
        <button type="button" className={cn(BTN_PRIMARY_SM, 'self-start')} onClick={reload}>
          Tentar de novo
        </button>
      </div>
    );
  }
  const lead = state.leads.find((l) => l.idleads === id);
  if (!lead) {
    return (
      <div className={CARD}>
        <h1 className={TITLE}>Lead não encontrado</h1>
        <p className="m-0 text-muted">Ele não está mais na lista do CRM, ou ficou sem responsável.</p>
      </div>
    );
  }
  return <Detail lead={lead} />;
}

export default function LeadCrm({ params }: LeadCrmProps) {
  return (
    <main className={PN_PAGE}>
      <Link href="/leads-crm" className="self-start text-[0.875rem] font-semibold text-accent-text no-underline hover:underline">
        ← Voltar para a lista
      </Link>
      <Suspense fallback={null}>
        <Loaded params={params} />
      </Suspense>
    </main>
  );
}
