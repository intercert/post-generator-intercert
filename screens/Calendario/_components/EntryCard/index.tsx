'use client';

import { usePrepare, usePrepareItems } from '@/hooks/use-prepare';
import { isBusy } from '@/lib/prepare/queue';
import { BTN_SMALL, HINT, INPUT, INPUT_SMALL, btn } from '@/styles/conta';
import { cn } from '@/lib/utils';
import {
  ENTRY_STATUSES,
  MONTH_NAMES,
  STATUS_LABELS,
  entryKey,
  formatDay,
  parseISO,
  weekdayOf,
  type EntryStatus
} from '@/lib/calendar';
import { setEntryStatus } from '@/hooks/use-calendar';
import GenerateLink from '../GenerateLink';
import { TOUCH, entryLabel, statusMark, ordinal, scrollToDay } from '../../shared';
import type { EntryCardProps } from './types';

// Bolinha e etiqueta de cada situação (a cor segue o status).
const STATUS_BADGE: Record<EntryStatus, string> = {
  pendente: 'bg-accent-wash text-accent-text',
  gerado: 'bg-warn-wash text-warn-text',
  agendado: 'bg-sched-wash text-sched-text',
  postado: 'bg-ok-wash text-ok'
};

const BADGE = 'px-2.5 py-0.5 rounded-[999px] text-[0.75rem] font-bold';

/** A lista só rola no celular: nas telas maiores a grade já mostra o dia (nelas é a grade que rola). */
const scrollToCard = (el: HTMLElement | null) => {
  if (el && window.matchMedia('(max-width: 819px)').matches) scrollToDay(el);
};

export default function EntryCard({
  entry,
  ofDay,
  today,
  post,
  wanted,
  onEdit,
  onView
}: EntryCardProps) {
  const p = parseISO(entry.date);
  const isToday = entry.date === today;
  const late = entry.date < today && entry.status === 'pendente';
  const prepare = usePrepare();
  const preparing = usePrepareItems().some((i) => i.key === entryKey(entry.date, entry.slot) && isBusy(i));

  return (
    <li
      ref={wanted ? scrollToCard : undefined}
      data-wanted={wanted}
      className="data-[wanted=true]:bg-accent-wash flex gap-4 px-5 py-[18px] border border-line rounded-(--radius-card) bg-surface data-[today=true]:shadow-[inset_4px_0_0_var(--pop)] data-[status=postado]:bg-[color-mix(in_srgb,var(--ok-wash)_30%,var(--surface))] [@media(max-width:519px)]:gap-3 [@media(max-width:519px)]:p-3.5"
      data-today={isToday}
      data-status={entry.status}
    >
      <div className="flex flex-none flex-col items-center self-start w-[58px] py-2 rounded-xl bg-canvas leading-[1.1] text-center" aria-hidden="true">
        <strong className="font-mono text-[1.5rem] font-extrabold">{p?.day}</strong>
        <span className="text-[0.8125rem] font-[650] text-accent-text">{p ? MONTH_NAMES[p.month].slice(0, 3) : ''}</span>
        <small className="font-mono text-[0.75rem] text-muted">{weekdayOf(entry.date)}</small>
      </div>

      {post && (
        <button
          type="button"
          className="flex-none self-start h-[84px] w-[84px] p-0 overflow-hidden border-[1.5px] border-line rounded-[10px] bg-accent-wash cursor-pointer [@media(max-width:519px)]:h-[60px] [@media(max-width:519px)]:w-[60px]"
          onClick={() => onView(entryKey(entry.date, entry.slot))}
          aria-label={`Ver o post de ${formatDay(entry.date)}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="block h-full w-full object-cover" src={post.imageUrl} alt="" />
        </button>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <h3 className="text-[1.0625rem] font-bold">{entryLabel(entry)}</h3>
          {ofDay > 1 && <span className={`${BADGE} bg-canvas text-muted shadow-[inset_0_0_0_1px_var(--line)]`}>{ordinal(entry.slot)} post</span>}
          <span className={`${BADGE} ${STATUS_BADGE[entry.status]}`} data-status={entry.status}>
            {statusMark(entry.status)}
            {STATUS_LABELS[entry.status]}
          </span>
          {isToday && <span className={`${BADGE} bg-pop text-on-pop`}>Hoje</span>}
          {late && <span className={`${BADGE} bg-danger-wash text-danger`}>Atrasado</span>}
        </div>
        {entry.ocasioes.length > 1 && (
          <ul className="mt-1 pl-[18px] list-disc text-muted text-[0.9375rem]">
            {entry.ocasioes.slice(1).map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        )}
        {entry.objetivo && <p className="mt-1.5 font-semibold">{entry.objetivo}</p>}
        {entry.detalhes && <p className={HINT}>{entry.detalhes}</p>}

        <div className="flex flex-wrap items-center gap-2 mt-3">
          {post && (
            <button type="button" className={btn('primary', BTN_SMALL, TOUCH)} onClick={() => onView(entryKey(entry.date, entry.slot))}>
              Ver post
            </button>
          )}
          {!post && (entry.status === 'pendente' || entry.status === 'gerado') && (
            <button type="button" className={btn('primary', BTN_SMALL, TOUCH)} disabled={preparing} onClick={() => prepare(entry)} title="Gera a arte e a legenda e sugere o horário. Nada é agendado sem a sua aprovação.">
              {preparing ? 'Preparando…' : 'Preparar e sugerir horário'}
            </button>
          )}
          <GenerateLink className={btn('quiet', BTN_SMALL, TOUCH)} date={entry.date} slot={entry.slot} status={entry.status}>
            {post ? 'Gerar de novo' : 'Gerar post'}
          </GenerateLink>
          <button type="button" className={btn('quiet', BTN_SMALL, TOUCH)} onClick={() => onEdit(entry)}>
            Editar
          </button>
          <label>
            <span className="sr-only">
              Situação do post de {formatDay(entry.date)}
              {ofDay > 1 ? `, ${ordinal(entry.slot)} do dia` : ''}
            </span>
            <select
              title="Só marca o calendário: não publica nem agenda"
              className={cn(INPUT, INPUT_SMALL, TOUCH)}
              value={entry.status}
              onChange={(e) => setEntryStatus(entry, e.target.value as EntryStatus)}
            >
              {ENTRY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </li>
  );
}
