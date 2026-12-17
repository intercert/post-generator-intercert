'use client';

// "Funis no mês" no Calendário: o plano dos funis aprovados caindo nos dias do calendário. Só MOSTRA (AD-8): nada vira post,
// é agendado nem publicado aqui; o dono continua criando os posts pelo fluxo de hoje. Também deixa o dono dizer quando cada
// funil aprovado começa (o "dia N" de cada peça conta a partir daí).
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { FUNNEL_STAGE_LABEL, PIECE_KIND_LABEL } from '@/lib/agents/funnel-types';
import { MONTH_NAMES, formatDay, isValidDate, weekdayOf } from '@/lib/calendar';
import { campaignHref } from '@/lib/campaign/steps';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, ERROR_BOX, INPUT, NOTICE_OK, PN_CARD, PN_EYEBROW } from '@/styles/painel';
import { fetchAgenda, publishAgendaItems, putFunnelStart, useAgendaOn, type Agenda, type AgendaItem } from '../../funnel-agenda-client';
import '../../funil-agenda.css';
import type { FunnelAgendaProps } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Load = { key: string; agenda: Agenda } | { key: string; error: string };

/** O funil aberto no passo Plano da Campanha. */
const funnelHref = (id: string) => campaignHref({ passo: 'plano', parte: 'funil', id });

/** A marca discreta de um dia da grade: quantas peças de funil caem nele. Leva ao funil (ou à lista, se há mais de um). */
export function FunnelDayMark({ date }: { date: string }) {
  const items = useAgendaOn(date);
  if (items.length === 0) return null;
  const late = items.some((i) => i.atrasado);
  const label = `${plural(items.length, 'peça de funil', 'peças de funil')} em ${formatDay(date)}${late ? ', com atraso' : ''}`;
  const ids = new Set(items.map((i) => i.funnelId));
  const className = 'fa-mark';
  const content = (
    <>
      <span aria-hidden="true">◆</span> {items.length}
    </>
  );
  return ids.size === 1 ? (
    <Link className={className} data-late={late} href={funnelHref(items[0].funnelId)} aria-label={label} title={label}>
      {content}
    </Link>
  ) : (
    <a className={className} data-late={late} href="#funis-no-mes" aria-label={label} title={label}>
      {content}
    </a>
  );
}

function ItemRow({ item }: { item: AgendaItem }) {
  return (
    <li className="fa-item" data-late={item.atrasado}>
      <div className="fa-item-top">
        <span className="fa-stage" data-stage={item.etapa}>
          {FUNNEL_STAGE_LABEL[item.etapa]}
        </span>
        <span className="fa-kind">{PIECE_KIND_LABEL[item.tipo]}</span>
        <span className="fa-day">Dia {item.dia}</span>
      </div>
      <p className="fa-title">{item.titulo}</p>
      {item.cta && (
        <p className="fa-cta">
          <strong>Chamada:</strong> {item.cta}
        </p>
      )}
      <p className="fa-meta">
        <Link href={funnelHref(item.funnelId)}>{item.funnelTitulo}</Link>
      </p>
      <div className="fa-tags">
        <span className="fa-tag" data-on={item.enviada}>
          {item.enviada ? '✓ Enviada à agência' : 'Ainda não enviada à agência'}
        </span>
        {item.ligado && item.postDate && (
          <span className="fa-tag" data-on="true">
            ✓ Post ligado: {formatDay(item.postDate)}
            {item.postSlot ? ` (${item.postSlot}º post)` : ''}
          </span>
        )}
      </div>
      {item.atrasado && (
        <p className="fa-late" role="status">
          <span aria-hidden="true">⚠ </span>
          <strong>Atrasado:</strong> o dia {formatDay(item.date)} já passou e esta peça ainda não tem post ligado.
        </p>
      )}
    </li>
  );
}

function StartForm({ funnel, onDone }: { funnel: { id: string; titulo: string }; onDone: (message: string) => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldId = `fa-inicio-${funnel.id}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidDate(value)) return setError('Escolha um dia válido para começar.');
    setBusy(true);
    setError(null);
    try {
      await putFunnelStart(funnel.id, value);
      onDone(`“${funnel.titulo}” começa em ${formatDay(value, true)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível definir o início.');
      setBusy(false);
    }
  }

  return (
    <li className="fa-start">
      <form onSubmit={(e) => void submit(e)}>
        <div className="fa-start-name">
          <Link href={funnelHref(funnel.id)}>{funnel.titulo}</Link>
        </div>
        <div className="fa-start-row">
          <label htmlFor={fieldId} className="fa-start-label">
            Começa em
          </label>
          <input id={fieldId} className={cn(INPUT, 'w-auto! py-1.5! text-[0.875rem]')} type="date" value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} />
          <button type="submit" className={BTN_PRIMARY_SM} disabled={busy || !value}>
            {busy ? 'Salvando…' : 'Definir início'}
          </button>
        </div>
        {error && (
          <p className="fa-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </li>
  );
}

export default function FunnelAgenda({ year, month, today }: FunnelAgendaProps) {
  const monthKey = `${year}-${pad(month + 1)}`;
  const monthName = MONTH_NAMES[month];

  const [load, setLoad] = useState<Load | null>(null);
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  // Busca a agenda do mês mostrado; trocar de mês (ou definir um início) busca de novo
  useEffect(() => {
    const controller = new AbortController();
    fetchAgenda(monthKey, today, controller.signal)
      .then((agenda) => setLoad({ key: monthKey, agenda }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ key: monthKey, error: err instanceof Error ? err.message : 'Não foi possível carregar os funis do mês.' });
      });
    return () => controller.abort();
  }, [monthKey, today, reload]);

  const current = load?.key === monthKey ? load : null;
  const agenda = current && 'agenda' in current ? current.agenda : null;
  const error = current && 'error' in current ? current.error : null;
  const items = useMemo(() => agenda?.itens ?? [], [agenda]);

  // A grade do calendário mostra a marca de cada dia a partir da mesma lista
  useEffect(() => {
    publishAgendaItems(items);
    return () => publishAgendaItems([]);
  }, [items]);

  const days = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of items) map.set(item.date, [...(map.get(item.date) ?? []), item]);
    return [...map.entries()];
  }, [items]);
  const late = items.filter((i) => i.atrasado).length;
  const semInicio = agenda?.semInicio ?? [];
  const loading = !agenda && !error;

  return (
    <section id="funis-no-mes" className={cn(PN_CARD, 'fa mb-6')} aria-labelledby="fa-title">
      <div className="fa-head">
        <div>
          <p className={PN_EYEBROW}>Funil</p>
          <h2 id="fa-title">Funis no mês</h2>
          <p className="fa-hint">
            As peças dos funis aprovados caem nos dias de {monthName}, contando do dia em que cada funil começa. Aqui você só acompanha: os posts continuam sendo criados por você.
          </p>
        </div>
        <Link className={BTN_QUIET_SM} href={campaignHref({ passo: 'plano', parte: 'funil' })}>
          Abrir o fazedor de funil
        </Link>
      </div>

      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}
      {loading && (
        <p className="fa-hint" role="status">
          Carregando os funis de {monthName}…
        </p>
      )}
      {error && (
        <div className="fa-fail">
          <p role="alert" className={ERROR_BOX}>
            {error}
          </p>
          <button type="button" className={BTN_QUIET_SM} onClick={() => setReload((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}

      {semInicio.length > 0 && (
        <div className="fa-block">
          <h3>Defina quando começa</h3>
          <p className="fa-hint">Estes funis estão aprovados, mas ainda não têm dia de início, então ficam fora do calendário.</p>
          <ul className="fa-starts" aria-label="Funis aprovados sem dia de início">
            {semInicio.map((f) => (
              <StartForm
                key={f.id}
                funnel={f}
                onDone={(message) => {
                  setNotice(message);
                  setReload((n) => n + 1);
                }}
              />
            ))}
          </ul>
        </div>
      )}

      {agenda && items.length === 0 && (
        <div className="fa-empty">
          <p>
            <strong>Nenhum funil aprovado com início definido em {monthName}.</strong>
          </p>
          <p>
            Para ver as peças aqui: <Link href={campaignHref({ passo: 'plano', parte: 'funil' })}>crie um funil</Link>, aprove-o na caixa de Aprovações e defina quando ele começa.
          </p>
        </div>
      )}

      {items.length > 0 && (
        <div className="fa-block">
          <p className="fa-summary" role="status">
            {plural(items.length, 'peça de funil', 'peças de funil')} em {monthName}
            {late > 0 ? ` · ${plural(late, 'atrasada', 'atrasadas')}` : ''}
          </p>
          <ol className="fa-days" aria-label={`Peças de funil por dia em ${monthName}`}>
            {days.map(([date, list]) => (
              <li key={date} className="fa-dayrow">
                <h3 className="fa-date">
                  {formatDay(date)} · {weekdayOf(date)}
                </h3>
                <ul className="fa-items">
                  {list.map((item) => (
                    <ItemRow key={`${item.funnelId}:${item.pieceId}`} item={item} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
