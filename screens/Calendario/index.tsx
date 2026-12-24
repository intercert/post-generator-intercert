'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ACTIONS, ACTION_BTN, BTN_SMALL, CAL_TOOL, CAL_TOOL_QUIET, ERROR, NOTICE_OK, Q, SHELL, btn } from '@/styles/conta';
import {
  ENTRY_STATUSES,
  MAX_POSTS_PER_DAY,
  MONTH_NAMES,
  STATUS_LABELS,
  WEEKDAY_SHORT,
  entryKey,
  formatDay,
  isValidDate,
  monthWeeks,
  needsWork,
  parseISO,
  toISO,
  type CalendarEntry,
  type EntryStatus
} from '@/lib/calendar';
import { removeEntryWarning } from '@/lib/calendar-warnings';
import { postsStore, usePostsStatus, useSavedPosts } from '@/lib/post-store';
import { importEntries, removeEntry, saveEntry, useCalendar, useCalendarStatus, type EntryRef } from '@/hooks/use-calendar';
import { describeMonthSummary, summarizeMonth } from '@/lib/month-summary';
import { useQueryParam } from '@/hooks/use-query-param';
import { useToday } from '@/hooks/use-today';
import GenerateLink, { confirmRegenerate } from './_components/GenerateLink';
import { lookupSchedule } from './publicacao-client';
import StrategistPanel from './_components/StrategistPanel';
import FunnelAgenda, { FunnelDayMark } from './_components/FunnelAgenda';
import EntryDialog from './_components/EntryDialog';
import ImportDialog from './_components/ImportDialog';
import ViewPostDialog from './_components/ViewPostDialog';
import EntryCard from './_components/EntryCard';
import { TOUCH, entryLabel, statusMark, ordinal, scrollToDay } from './shared';
import type { Editing } from './types';

// Calendário do mês: dias, números e etiquetas dos posts.
const STEPPER_BTN =
  'grid place-items-center h-10 w-10 border border-line rounded-[50%] bg-surface-high text-ink text-[1rem] leading-none cursor-pointer transition-[background-color] duration-120 hover:text-accent-text focus-visible:outline-offset-[-3px]! [@media(max-width:899px)]:h-11 [@media(max-width:899px)]:w-11';
const CAL_DAY_BASE = 'relative flex flex-col items-stretch gap-1 min-h-[76px] px-2.5 py-2 border rounded-[14px] text-ink';
const CAL_NUM =
  'relative z-[1] grid flex-none place-items-start font-mono text-[0.75rem] font-normal tabular-nums group-data-[today=true]/day:h-5 group-data-[today=true]/day:w-5 group-data-[today=true]/day:place-items-center group-data-[today=true]/day:rounded-[50%] group-data-[today=true]/day:bg-accent group-data-[today=true]/day:font-medium';
const CAL_CHIP =
  'relative z-[1] flex items-center gap-1.5 w-fit max-w-full min-w-0 px-2.5 py-0.5 rounded-full bg-accent-wash text-accent-text text-[0.75rem] leading-[1.25] font-[650] text-left cursor-pointer transition-[filter] duration-120 hover:brightness-[0.96] focus-visible:outline-offset-1! data-[status=gerado]:bg-pop data-[status=gerado]:text-on-pop data-[status=agendado]:bg-sched-wash data-[status=agendado]:text-sched-text data-[status=postado]:bg-surface-variant data-[status=postado]:text-ink';
const CAL_ADD_BASE = 'font-[650] text-accent-text cursor-pointer opacity-0 group-hover/day:opacity-100 focus-visible:opacity-100 focus-visible:outline-offset-[-3px]!';
const CAL_ADD_EMPTY = `${CAL_ADD_BASE} absolute inset-0 z-0 block px-3 py-2 text-right text-[1.25rem] leading-7 transition-[opacity] duration-120`;
const CAL_ADD = `${CAL_ADD_BASE} mt-auto self-start px-1.5 py-[3px] rounded-md text-[0.75rem] transition-[opacity,background-color] duration-120 hover:bg-accent-wash`;
const LEGEND_DOT: Record<EntryStatus, string> = { pendente: 'bg-brand', gerado: 'bg-(--pop-fill)', agendado: 'bg-sched', postado: 'bg-muted' };
const CHIP_DOT: Record<EntryStatus, string> = { pendente: 'bg-accent', gerado: 'bg-on-pop', agendado: 'bg-sched', postado: 'bg-muted' };

const LEGEND_LABELS: Record<EntryStatus, (n: number) => string> = {
  pendente: () => 'a fazer',
  gerado: (n) => (n === 1 ? 'gerado' : 'gerados'),
  agendado: (n) => (n === 1 ? 'agendado' : 'agendados'),
  postado: (n) => (n === 1 ? 'postado' : 'postados')
};

export default function CalendarPage() {
  const router = useRouter();
  const entries = useCalendar();
  const { status: calendarStatus } = useCalendarStatus();
  const posts = useSavedPosts();
  const { status: postsStatus } = usePostsStatus();
  const today = useToday();
  // Dia pedido no endereço (?data=AAAA-MM-DD): o calendário abre no mês dele, com o dia destacado
  const dataParam = useQueryParam('data');
  const wanted = isValidDate(dataParam) ? dataParam : '';

  const [view, setView] = useState<{ year: number; month: number } | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [importing, setImporting] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ao chegar outro dia no endereço (ou ao sair da tela), o mês escolhido antes deixa de valer
  useEffect(() => {
    if (!wanted) return;
    return () => setView(null);
  }, [wanted]);

  // Cada data guarda até 2 posts; byKey acha um deles pela data e posição
  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const e of entries) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return map;
  }, [entries]);
  const byKey = useMemo(() => new Map(entries.map((e) => [entryKey(e.date, e.slot), e])), [entries]);
  const existingKeys = useMemo(() => new Set(byKey.keys()), [byKey]);

  // Sem a lista de posts, "Gerar post" substituiria um salvo sem perguntar
  if (!today || calendarStatus === 'loading' || postsStatus === 'loading') {
    return (
      <main className={SHELL}>
        <PageHeader href="/calendario" className="mb-6" />
        <p className="text-muted" role="status">
          Carregando o calendário…
        </p>
      </main>
    );
  }

  const now = parseISO(today)!;
  const opening = parseISO(wanted) ?? now;
  const { year, month } = view ?? { year: opening.year, month: opening.month };
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthEntries = entries.filter((e) => e.date.startsWith(prefix));
  const summary = summarizeMonth(monthEntries);
  const next = entries.find((e) => e.date >= today && needsWork(e.status));
  const weeks = monthWeeks(year, month);

  function flash(message: string) {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
  }

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  const entriesOn = (date: string) => entriesByDate.get(date) ?? [];

  /** Primeira data, a partir de `from`, que ainda tem vaga para um post. */
  function nextOpenDate(from: string): string {
    const start = parseISO(from);
    if (!start) return from;
    for (let i = 0; i < 366; i++) {
      const d = new Date(start.year, start.month, start.day + i);
      const date = toISO(d.getFullYear(), d.getMonth(), d.getDate());
      if (entriesOn(date).length < MAX_POSTS_PER_DAY) return date;
    }
    return from;
  }

  async function handleSave(entry: CalendarEntry, previous: EntryRef | undefined, generate: boolean) {
    if (previous) {
      const before = byKey.get(entryKey(previous.date, previous.slot));
      // O agendamento fica preso ao dia: mudar a data o deixaria solto, sem como cancelar pela tela
      if ((previous.date !== entry.date || previous.slot !== entry.slot) && (await lookupSchedule(previous.date, previous.slot, before?.status))) {
        return 'Este post está agendado. Antes de mudar a data, cancele o agendamento em "Ver post gerado", em "Publicar ou agendar".';
      }
      if (generate && posts[entryKey(previous.date, previous.slot)] && !(await confirmRegenerate(previous.date, previous.slot, before?.status))) return;
    }
    const error = await saveEntry(entry, previous);
    if (error) return error;
    setFailure(null);
    setEditing(null);
    const p = parseISO(entry.date);
    if (p) setView({ year: p.year, month: p.month });
    flash(`Post de ${formatDay(entry.date)} salvo.`);
    if (generate) router.push(`/?data=${entry.date}&pos=${entry.slot}&auto=1`);
  }

  async function handleDelete(entry: CalendarEntry) {
    const schedule = await lookupSchedule(entry.date, entry.slot, entry.status);
    if (!(await confirmDialog({ title: 'Excluir do calendário?', text: removeEntryWarning(formatDay(entry.date), schedule), confirmLabel: 'Excluir', danger: true }))) return;
    const error = await removeEntry(entry);
    if (error) return error;
    setFailure(null);
    setEditing(null);
    flash(`Post de ${formatDay(entry.date)} excluído do calendário.`);
    // A arte sai junto no servidor; a lista de posts da tela precisa saber
    await postsStore.refresh();
  }

  async function handleImport(list: CalendarEntry[]) {
    const error = await importEntries(list);
    setImporting(false);
    if (error) {
      setFailure(error);
      return;
    }
    setFailure(null);
    const first = parseISO(list[0]?.date);
    if (first) setView({ year: first.year, month: first.month });
    flash(`${list.length} ${list.length === 1 ? 'post importado' : 'posts importados'}.`);
  }

  return (
    <main className={SHELL}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <PageHeader href="/calendario" description="Planeje os dias com antecedência. No dia, é só abrir e gerar, já com tudo preenchido e no padrão da marca." />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button type="button" className={btn('quiet', CAL_TOOL, CAL_TOOL_QUIET)} onClick={() => setImporting(true)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 1.5h5l3 3V14a.5.5 0 0 1-.5.5h-7.5A.5.5 0 0 1 3.5 14V2a.5.5 0 0 1 .5-.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/><path d="M9 1.5V5h3.5M5.5 8h5M5.5 10.5h5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>
            Importar de um texto
          </button>
          <button
            type="button"
            className={btn('primary', CAL_TOOL)}
            onClick={() => setEditing({ entry: null, date: nextOpenDate(today) })}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
            Adicionar post
          </button>
        </div>
      </div>

      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}
      {failure && (
        <p role="alert" className={ERROR}>
          {failure}
        </p>
      )}

      <StrategistPanel year={year} month={month} entries={entries} />
      <FunnelAgenda year={year} month={month} today={today} />

      <div className="grid items-start gap-4 min-[1180px]:grid-cols-[minmax(0,1fr)_320px] min-[1180px]:gap-6">
      <section className="min-w-0 p-5 border border-line rounded-(--radius-card) bg-surface" aria-label="Calendário do mês">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-[18px]">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 font-display text-[1.375rem] font-semibold leading-[1.1] tracking-[-0.02em]">
            {MONTH_NAMES[month].charAt(0).toUpperCase() + MONTH_NAMES[month].slice(1)} de {year}
          </h2>
          <div className="inline-flex gap-1.5">
            <button type="button" className={STEPPER_BTN} onClick={() => shift(-1)} aria-label="Mês anterior">
              ‹
            </button>
            <button type="button" className={STEPPER_BTN} onClick={() => shift(1)} aria-label="Próximo mês">
              ›
            </button>
          </div>
          {(year !== now.year || month !== now.month) && (
            <button type="button" className={btn('quiet', BTN_SMALL)} onClick={() => setView({ year: now.year, month: now.month })}>
              Hoje
            </button>
          )}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] font-medium text-muted">
        {ENTRY_STATUSES.map((st) => {
          const count = monthEntries.filter((e) => e.status === st).length;
          return (
            <span key={st} className="inline-flex items-center gap-[7px]" data-status={st}>
              <i className={`h-2 w-2 rounded-[999px] ${LEGEND_DOT[st]}`} aria-hidden="true" />
              {count} {LEGEND_LABELS[st](count)}
            </span>
          );
        })}
        </p>
      </div>

      <div className="hidden min-[820px]:grid grid-cols-7 gap-2" role="group" aria-label={`Calendário de ${MONTH_NAMES[month]} de ${year}`}>
        {WEEKDAY_SHORT.map((d) => (
          <div key={d} className="px-1 pt-2 pb-1 font-mono text-[0.6875rem] font-medium tracking-[0.08em] uppercase text-left text-muted" aria-hidden="true">
            {d}
          </div>
        ))}
        {weeks.flat().map((date, i) => {
          if (!date) return <div key={`blank-${i}`} className={`${CAL_DAY_BASE} border-transparent bg-transparent`} aria-hidden="true" />;
          const dayEntries = entriesOn(date);
          const day = Number(date.slice(8));
          return (
            <div
              key={date}
              ref={date === wanted ? scrollToDay : undefined}
              data-wanted={date === wanted}
              className={`${CAL_DAY_BASE} data-[wanted=true]:ring-2 data-[wanted=true]:ring-accent group/day border-line bg-surface-high transition-[background-color] duration-120 hover:bg-accent-wash data-[weekend=true]:bg-background data-[today=true]:border-accent`}
              data-today={date === today}
              data-past={date < today}
              data-weekend={i % 7 === 0 || i % 7 === 6}
              data-count={dayEntries.length}
            >
              <span className={`${CAL_NUM} ${dayEntries.length > 0 ? 'text-ink' : 'text-muted group-data-[today=true]/day:text-on-accent'}`}>{day}</span>
              {date === today && <span className="mt-auto text-accent-text text-[0.75rem] font-medium">Hoje</span>}
              <FunnelDayMark date={date} />
              {dayEntries.map((entry) => {
                const post = posts[entryKey(entry.date, entry.slot)];
                return (
                  <button
                    key={entry.slot}
                    type="button"
                    className={CAL_CHIP}
                    data-status={entry.status}
                    aria-label={`${formatDay(date)}${dayEntries.length > 1 ? `, ${ordinal(entry.slot)} post` : ''}: ${entryLabel(entry)}, ${STATUS_LABELS[entry.status]}`}
                    onClick={() => setEditing({ entry, date })}
                  >
                    {post ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="hidden" src={post.imageUrl} alt="" />
                    ) : (
                      <i className={`h-2 w-2 flex-none rounded-[999px] ${CHIP_DOT[entry.status]}`} aria-hidden="true" />
                    )}
                    <span className="block overflow-hidden text-ellipsis whitespace-nowrap">
                      {statusMark(entry.status)}
                      {entryLabel(entry)}
                    </span>
                    {entry.ocasioes.length > 1 && <b className="flex-none ml-auto opacity-80">+{entry.ocasioes.length - 1}</b>}
                  </button>
                );
              })}
              {dayEntries.length < MAX_POSTS_PER_DAY && (
                <button
                  type="button"
                  className={dayEntries.length === 0 ? CAL_ADD_EMPTY : CAL_ADD}
                  data-empty={dayEntries.length === 0}
                  aria-label={
                    dayEntries.length === 0
                      ? `Adicionar post em ${formatDay(date)}`
                      : `Adicionar o ${ordinal(2)} post de ${formatDay(date)}`
                  }
                  onClick={() => setEditing({ entry: null, date })}
                >
                  <span aria-hidden="true">{dayEntries.length === 0 ? '+' : '+ 2º post'}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      </section>

      <aside className="grid gap-4 order-[-1] min-[1180px]:order-[0] min-[1180px]:sticky min-[1180px]:top-[calc(var(--topbar-h)+12px)]">
      {next && (
        <section className="flex flex-col flex-wrap items-stretch gap-5 mb-0 p-5 rounded-(--radius-card) bg-brand text-on-brand" aria-labelledby="next-title">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-none flex-row items-baseline justify-start self-start gap-1.5 w-auto px-3 py-1 rounded-full bg-[#0a0a0b] text-[#f4f4f6] leading-[1.05]" aria-hidden="true">
              <strong className="font-mono text-[0.8125rem] font-medium tracking-[-0.02em]">{Number(next.date.slice(8))}</strong>
              <span className="font-mono text-[0.8125rem] font-normal text-[#f4f4f6]">{MONTH_NAMES[Number(next.date.slice(5, 7)) - 1].slice(0, 3)}</span>
            </div>
            <h2 id="next-title" className="font-mono! text-[0.6875rem] font-medium tracking-[0.08em] uppercase opacity-90">
              {next.date === today ? 'Para postar hoje' : 'Próximo post'}
              <span className="sr-only">, {formatDay(next.date)}</span>
            </h2>
          </div>
          <div className="flex-none min-w-0">
            <p className="font-display text-[1.75rem] font-semibold leading-[1.2] tracking-[-0.015em]">
              {entryLabel(next)}
              {next.ocasioes.length > 1 && ` +${next.ocasioes.length - 1}`}
            </p>
            {next.objetivo && next.ocasioes.length > 0 && <p className="mt-0.5 opacity-85">{next.objetivo}</p>}
          </div>
          <GenerateLink
            className={btn('onBrand', 'min-h-11 border-0 bg-[#0a0a0b] text-[#f4f4f6] hover:bg-[#0a0a0b]')}
            date={next.date}
            slot={next.slot}
            status={next.status}
          >
            {posts[entryKey(next.date, next.slot)] ? 'Gerar de novo' : 'Gerar post'}
          </GenerateLink>
        </section>
      )}

      {summary.total > 0 && (
        <section className="grid gap-3 px-5 py-4 border border-line rounded-(--radius-card) bg-surface" aria-label="Resumo do mês">
          <p className="flex items-baseline justify-between gap-3">
            <strong className="font-sans text-[0.9375rem] font-semibold">{MONTH_NAMES[month].charAt(0).toUpperCase() + MONTH_NAMES[month].slice(1)}</strong>
            <span className="font-mono text-[0.8125rem] text-muted">{describeMonthSummary(summary)}</span>
          </p>
          <div
            className="flex h-2 overflow-hidden rounded-full bg-surface-variant"
            role="img"
            aria-label={`${summary.postados} postados e ${summary.agendados} agendados, de ${summary.total} posts em ${MONTH_NAMES[month]}`}
          >
            <i className="block h-full bg-(--pop-fill)" data-kind="postado" style={{ width: `${(summary.postados / summary.total) * 100}%` }} />
            <i className="block h-full bg-(--pop-fill) opacity-55" data-kind="gerado" style={{ width: `${(monthEntries.filter((e) => e.status === 'gerado').length / summary.total) * 100}%` }} />
            <i className="block h-full bg-sched" data-kind="agendado" style={{ width: `${(summary.agendados / summary.total) * 100}%` }} />
          </div>
        </section>
      )}
      </aside>
      </div>

      <section aria-labelledby="agenda-title" className="mt-10">
        <h2 id="agenda-title" className={Q}>
          Posts de {MONTH_NAMES[month]}
        </h2>
        {monthEntries.length === 0 ? (
          <div className="grid justify-items-start gap-1 p-5 border-[1.5px] border-dashed border-line-strong rounded-(--radius-card) text-muted font-semibold">
            <p>Nenhum post planejado em {MONTH_NAMES[month]}.</p>
            <div className={ACTIONS}>
              <button type="button" className={btn('primary', BTN_SMALL, ACTION_BTN, TOUCH)} onClick={() => setEditing({ entry: null, date: nextOpenDate(today) })}>
                Adicionar post
              </button>
              <button type="button" className={btn('quiet', BTN_SMALL, ACTION_BTN, TOUCH)} onClick={() => setImporting(true)}>
                Importar de um texto
              </button>
            </div>
          </div>
        ) : (
          <ul className="grid gap-3 overflow-hidden border-[1.5px] border-line rounded-(--radius-card) bg-surface">
            {monthEntries.map((entry) => (
              <EntryCard
                key={entryKey(entry.date, entry.slot)}
                entry={entry}
                ofDay={entriesOn(entry.date).length}
                today={today}
                post={posts[entryKey(entry.date, entry.slot)]}
                wanted={entry.date === wanted && entry.slot === entriesOn(entry.date)[0]?.slot}
                onEdit={(e) => setEditing({ entry: e, date: e.date })}
                onView={setViewing}
              />
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <EntryDialog
          key={editing.entry ? entryKey(editing.entry.date, editing.entry.slot) : `new-${editing.date}`}
          editing={editing}
          entriesOn={entriesOn}
          hasPost={!!(editing.entry && posts[entryKey(editing.entry.date, editing.entry.slot)])}
          onViewPost={(entry) => {
            setEditing(null);
            setViewing(entryKey(entry.date, entry.slot));
          }}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setEditing(null)}
        />
      )}
      {viewing && posts[viewing] && (
        <ViewPostDialog
          key={viewing}
          entry={byKey.get(viewing)}
          post={posts[viewing]}
          ofDay={entriesOn(posts[viewing].date).length}
          onClose={() => setViewing(null)}
        />
      )}
      {importing && (
        <ImportDialog
          defaultYear={year}
          existingKeys={existingKeys}
          onImport={handleImport}
          onClose={() => setImporting(false)}
        />
      )}
    </main>
  );
}
