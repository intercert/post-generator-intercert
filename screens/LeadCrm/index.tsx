'use client';

import { ArrowLeft, CalendarDays, Mail, MessageCircle, Phone, StickyNote, Tag, UserRound, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Suspense, use, type ReactNode } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { CrmLeadAvatar, CrmLeadStatus } from '@/components/ui/CrmLeadMark';
import { useCrmLeads } from '@/hooks/use-crm-leads';
import type { CrmLead } from '@/lib/leads/crm-lista';
import { ageLabel, formatDateTime, formatPhone, mailHref, noteLines, splitInterests, telHref, whatsappHref, type NoteLine } from '@/lib/leads/crm-lista-view';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, PN_PAGE } from '@/styles/painel';
import type { LeadCrmProps } from './types';

const CARD = 'flex min-w-0 flex-col gap-4 rounded-(--radius-card) border border-line bg-surface p-5 sm:p-6';
const TITLE = 'm-0 flex items-center gap-2 font-display text-[1.0625rem] font-semibold';
const EMPTY = 'm-0 text-[0.9375rem] text-muted';

function Card({ title, icon: Icon, children }: { title: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <section className={CARD} aria-label={title}>
      <h2 className={TITLE}>
        {Icon && <Icon aria-hidden="true" className="size-4 text-accent-text" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Line({ icon: Icon, label, value, copy }: { icon: LucideIcon; label: string; value: string | undefined; copy?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 flex-none place-items-center rounded-full bg-surface-high text-muted">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[0.75rem] text-muted">{label}</dt>
        <dd className={cn('m-0 break-words', !value && 'text-muted')}>{value ?? 'Não informado'}</dd>
      </div>
      {copy && value && <CopyButton text={value} label={label.toLowerCase()} />}
    </div>
  );
}

function Notes({ lines }: { lines: NoteLine[] }) {
  if (lines.length === 0) return <p className={EMPTY}>Nenhuma anotação no CRM.</p>;
  return (
    <dl className="m-0 grid gap-x-6 gap-y-4 min-[560px]:grid-cols-2">
      {lines.map((line, i) => (
        <div key={i} className={cn('min-w-0', !line.label && 'min-[560px]:col-span-2')}>
          {line.label && <dt className="text-[0.75rem] text-muted">{line.label}</dt>}
          <dd className="m-0 whitespace-pre-wrap break-words leading-relaxed">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Detail({ lead }: { lead: CrmLead }) {
  const whatsapp = whatsappHref(lead.telefone);
  const tel = telHref(lead.telefone);
  const mail = mailHref(lead.email);
  const age = ageLabel(lead.created_at, new Date());
  const interests = splitInterests(lead.interesses);
  const notes = noteLines(lead.anotacoes);

  return (
    <>
      <header className="overflow-hidden rounded-(--radius-card) border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-4 bg-linear-to-r from-accent-wash to-transparent p-5 sm:p-6">
          <CrmLeadAvatar lead={lead} size="lg" />
          <div className="min-w-0 flex-1 basis-52">
            <h1 className="m-0 break-words font-display text-[clamp(1.375rem,1.1rem_+_1vw,1.875rem)] font-semibold leading-tight">{lead.nome ?? 'Sem nome'}</h1>
            <p className="mt-1 mb-0 text-[0.875rem] text-muted">
              Lead nº {lead.idleads}
              {age && ` · entrou ${age}`}
            </p>
          </div>
          <CrmLeadStatus lead={lead} />
        </div>
        {(whatsapp || tel || mail) && (
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3.5 sm:px-6">
            {whatsapp && (
              <a className={BTN_PRIMARY_SM} href={whatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" className="size-4" />
                Chamar no WhatsApp
              </a>
            )}
            {tel && (
              <a className={BTN_QUIET_SM} href={tel}>
                <Phone aria-hidden="true" className="size-4" />
                Ligar
              </a>
            )}
            {mail && (
              <a className={BTN_QUIET_SM} href={mail}>
                <Mail aria-hidden="true" className="size-4" />
                Enviar e-mail
              </a>
            )}
          </div>
        )}
      </header>

      <div className="grid items-start gap-3 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-3">
          <Card title="Contato" icon={Phone}>
            <dl className="m-0 flex flex-col gap-4">
              <Line icon={Phone} label="Telefone" value={formatPhone(lead.telefone)} copy />
              <Line icon={Mail} label="E-mail" value={lead.email} copy />
            </dl>
          </Card>
          <Card title="Anotações" icon={StickyNote}>
            <Notes lines={notes} />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Card title="Atendimento" icon={UserRound}>
            <dl className="m-0 flex flex-col gap-4">
              <Line icon={UserRound} label="Responsável" value={lead.nome_usuario} />
              <Line icon={CalendarDays} label="Entrada" value={lead.created_at ? formatDateTime(lead.created_at) : undefined} />
            </dl>
            {(lead.id_cliente || lead.id_origem) && (
              <p className="m-0 border-t border-line pt-3 text-[0.8125rem] text-muted">
                {[lead.id_cliente && `Cliente nº ${lead.id_cliente}`, lead.id_origem && `Origem nº ${lead.id_origem}`].filter(Boolean).join(' · ')}
              </p>
            )}
          </Card>
          <Card title="Interesses" icon={Tag}>
            {interests.length > 0 ? (
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {interests.map((interest, i) => (
                  <li key={`${interest}-${i}`} className="rounded-full bg-accent-wash px-3 py-1 text-[0.875rem] text-accent-text">
                    {interest}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={EMPTY}>Nenhum interesse anotado no CRM.</p>
            )}
          </Card>
          <p className="m-0 px-1 text-[0.8125rem] text-muted">Só consulta: para mudar qualquer dado, edite no CRM.</p>
        </div>
      </div>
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
    <main className={cn(PN_PAGE, 'max-w-[1040px] gap-4')}>
      <Link href="/leads-crm" className="inline-flex items-center gap-1.5 self-start text-[0.875rem] font-semibold text-accent-text no-underline hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar para a lista
      </Link>
      <Suspense fallback={null}>
        <Loaded params={params} />
      </Suspense>
    </main>
  );
}
