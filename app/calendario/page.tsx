'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ACTIONS,
  ACTION_BTN,
  BTN_SMALL,
  CAL_TOOL,
  CAL_TOOL_QUIET,
  ERROR,
  FIELDS,
  FIELD_HINT,
  HINT,
  INPUT,
  INPUT_DATE,
  INPUT_SMALL,
  LABEL,
  MODAL_BTN,
  MODAL_BTN_PRIMARY,
  NOTICE_OK,
  PICK,
  PICK_INPUT,
  FACE,
  FACE_PILL,
  Q,
  SHELL,
  btn
} from '@/styles/conta';
import Modal from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  ENTRY_LIMITS,
  ENTRY_STATUSES,
  MAX_POSTS_PER_DAY,
  MONTH_NAMES,
  STATUS_LABELS,
  WEEKDAY_SHORT,
  entryKey,
  formatDay,
  freeSlot,
  isValidDate,
  monthWeeks,
  needsWork,
  parseCalendarText,
  parseISO,
  toISO,
  weekdayOf,
  type CalendarEntry,
  type EntryStatus,
  type Slot
} from '@/lib/calendar';
import { getFormat } from '@/lib/formats';
import { LAYOUT_LABELS } from '@/lib/brand';
import PublishBlock from '@/components/ui/PublishBlock';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { deletePostWarning, removeEntryWarning } from '@/lib/calendar-warnings';
import { postsStore, usePostsStatus, useSavedPosts, type PostView } from '@/lib/post-store';
import {
  calendarStore,
  importEntries,
  removeEntry,
  saveEntry,
  setEntryStatus,
  useCalendar,
  useCalendarStatus,
  type EntryRef
} from '@/hooks/use-calendar';
import { describeMonthSummary, summarizeMonth } from '@/lib/month-summary';
import { useQueryParam } from '@/hooks/use-query-param';
import { useToday } from '@/hooks/use-today';
import GenerateLink, { confirmRegenerate } from './GenerateLink';
import { lookupSchedule } from './publicacao-client';
import PublicationRequest from './PublicationRequest';
import StrategistPanel from './StrategistPanel';

// ---- Estilos desta tela (as classes inteiras, para o Tailwind achar) ----

const TEXTAREA = 'min-h-36 resize-y leading-[1.5]';
const TEXTAREA_SHORT = 'min-h-20 resize-y leading-[1.5]';
const MONO = '[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] text-[0.8125rem] leading-[1.5]';
const LABEL_PLAIN = 'font-[650]';
const CAPTION_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2';
const COUNTER = 'text-[0.875rem] text-muted tabular-nums';
const CALLOUT = 'mt-3 px-4 py-3 border-l-4 border-accent rounded-[4px] bg-accent-wash text-ink';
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
const TOUCH = '[@media(max-width:899px)]:min-h-11';

// Bolinha e etiqueta de cada situação (a cor segue o status).
const STATUS_BADGE: Record<EntryStatus, string> = {
  pendente: 'bg-accent-wash text-accent-text',
  gerado: 'bg-warn-wash text-warn-text',
  agendado: 'bg-sched-wash text-sched-text',
  postado: 'bg-ok-wash text-ok'
};
const STATUS_DOT: Record<EntryStatus, string> = { pendente: 'bg-accent', gerado: 'bg-warn', agendado: 'bg-sched', postado: 'bg-ok' };
const BADGE = 'px-2.5 py-0.5 rounded-[999px] text-[0.75rem] font-bold';
const LEGEND_DOT: Record<EntryStatus, string> = { pendente: 'bg-brand', gerado: 'bg-(--pop-fill)', agendado: 'bg-sched', postado: 'bg-muted' };
const CHIP_DOT: Record<EntryStatus, string> = { pendente: 'bg-accent', gerado: 'bg-on-pop', agendado: 'bg-sched', postado: 'bg-muted' };

/** "quinta-feira, 22 de outubro de 2026", ou um aviso se a data não for válida. */
function dateHint(date: string): string {
  const p = parseISO(date);
  if (!p || !isValidDate(date)) return 'Escolha uma data válida.';
  const weekday = new Date(p.year, p.month, p.day).toLocaleDateString('pt-BR', { weekday: 'long' });
  return `${weekday}, ${formatDay(date, true)}`;
}

const LEGEND_LABELS: Record<EntryStatus, (n: number) => string> = {
  pendente: () => 'a fazer',
  gerado: (n) => (n === 1 ? 'gerado' : 'gerados'),
  agendado: (n) => (n === 1 ? 'agendado' : 'agendados'),
  postado: (n) => (n === 1 ? 'postado' : 'postados')
};

const entryLabel = (e: Pick<CalendarEntry, 'ocasioes' | 'objetivo'>) => e.ocasioes[0] ?? e.objetivo;

/** Marca antes do nome do post na grade: ✓ gerado ou postado, ◷ agendado. */
const statusMark = (status: EntryStatus) => (status === 'pendente' ? '' : status === 'agendado' ? '◷ ' : '✓ ');

const ordinal = (slot: Slot) => `${slot}º`;

/** Rola até a mensagem de erro quando ela aparece (função fixa: não rola de novo a cada tecla). */
const showNode = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'nearest' });
};

/** Leva até o dia pedido em ?data=. No quadro seguinte, para não perder para a rolagem da navegação. */
const scrollToDay = (el: HTMLElement | null) => {
  if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
};

/** A lista só rola no celular: nas telas maiores a grade já mostra o dia (nelas é a grade que rola). */
const scrollToCard = (el: HTMLElement | null) => {
  if (el && window.matchMedia('(max-width: 819px)').matches) scrollToDay(el);
};

interface Editing {
  /** Entrada existente (null = dia novo). */
  entry: CalendarEntry | null;
  date: string;
}

function EntryDialog({
  editing,
  entriesOn,
  hasPost,
  onViewPost,
  onSave,
  onDelete,
  onClose
}: {
  editing: Editing;
  /** Posts que já existem numa data. */
  entriesOn: (date: string) => CalendarEntry[];
  hasPost: boolean;
  onViewPost: (entry: CalendarEntry) => void;
  /** Devolvem a mensagem de erro, para a janela mostrar. */
  onSave: (entry: CalendarEntry, previous: EntryRef | undefined, generate: boolean) => Promise<string | void>;
  onDelete: (entry: CalendarEntry) => Promise<string | void>;
  onClose: () => void;
}) {
  const { entry } = editing;
  const [date, setDate] = useState(editing.date);
  const [ocasioes, setOcasioes] = useState((entry?.ocasioes ?? []).join('\n'));
  const [objetivo, setObjetivo] = useState(entry?.objetivo ?? '');
  const [detalhes, setDetalhes] = useState(entry?.detalhes ?? '');
  const [status, setStatus] = useState<EntryStatus>(entry?.status ?? 'pendente');
  const [error, setError] = useState<string | null>(null);
  // Ao salvar, o calendário já mostra o novo post; sem isso o aviso do dia piscaria "2 posts" antes de a janela fechar
  const [saving, setSaving] = useState(false);

  // Os outros posts da data escolhida (sem contar este mesmo, quando ele já existe) e a posição que este ocupa
  const others = entriesOn(date).filter((e) => !entry || e.date !== entry.date || e.slot !== entry.slot);
  const slot = entry && date === entry.date ? entry.slot : freeSlot(others.map((e) => e.slot));

  function commit(generate: boolean) {
    if (!isValidDate(date)) {
      setError('Escolha uma data válida.');
      return;
    }
    if (!slot) {
      setError(`${formatDay(date)} já tem ${MAX_POSTS_PER_DAY} posts. Escolha outro dia ou edite um deles.`);
      return;
    }
    const lines = ocasioes
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0 && !objetivo.trim()) {
      setError('Informe ao menos uma data comemorativa ou o objetivo do post.');
      return;
    }
    setSaving(true);
    setError(null);
    void onSave({ date, slot, ocasioes: lines, objetivo, detalhes, status }, entry ? { date: entry.date, slot: entry.slot } : undefined, generate)
      .then((message) => message && setError(message))
      .finally(() => setSaving(false));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    commit(false);
  }

  return (
    <Modal
      title={entry ? `Post de ${formatDay(entry.date)}` : 'Novo post no calendário'}
      description={
        entry && others.length > 0 && date === entry.date
          ? `Este é o ${ordinal(entry.slot)} dos ${MAX_POSTS_PER_DAY} posts do dia. O que você escrever aqui vai junto na geração.`
          : 'O que você escrever aqui vai junto na geração do post.'
      }
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {entry && (
            <button
              type="button"
              className={btn('danger', MODAL_BTN)}
              disabled={saving}
              onClick={() => {
                setSaving(true);
                setError(null);
                void onDelete(entry)
                  .then((message) => message && setError(message))
                  .finally(() => setSaving(false));
              }}
            >
              Excluir do calendário
            </button>
          )}
          <span className="flex-1" />
          {entry && hasPost && (
            <button type="button" className={btn('quiet', MODAL_BTN)} onClick={() => onViewPost(entry)}>
              Ver post gerado
            </button>
          )}
          <button type="submit" className={btn('quiet', MODAL_BTN)}>
            Salvar
          </button>
          <button type="button" className={btn('primary', MODAL_BTN_PRIMARY)} onClick={() => commit(true)}>
            Salvar e gerar post
          </button>
        </>
      }
    >
      <div className={FIELDS}>
        {error && (
          <p role="alert" className={ERROR} ref={showNode}>
            {error}
          </p>
        )}

        <div>
          <label htmlFor="e-date" className={LABEL}>
            Data da postagem
          </label>
          <input id="e-date" className={cn(INPUT, INPUT_DATE)} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <p className={HINT}>{dateHint(date)}</p>
          {others.length > 0 && !saving && (
            <p className="mt-1 text-[0.875rem] font-semibold text-accent-text data-[full=true]:text-danger" data-full={!slot}>
              {slot
                ? `Este dia já tem um post (${entryLabel(others[0])}). Este será o ${ordinal(slot)} do dia.`
                : `Este dia já tem ${MAX_POSTS_PER_DAY} posts.`}
            </p>
          )}
        </div>

        <fieldset className="min-w-0">
          <legend className={LABEL}>Situação</legend>
          <p className={FIELD_HINT}>Só marca o dia no calendário: não publica nem agenda nada.</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {ENTRY_STATUSES.map((s) => (
              <label key={s} className={PICK}>
                <input className={PICK_INPUT} type="radio" name="e-status" value={s} checked={status === s} onChange={() => setStatus(s)} />
                <span className={cn(FACE, FACE_PILL, 'inline-flex items-center gap-2 px-3.5 py-[7px] text-[0.9375rem]')} data-status={s}>
                  <i className={`h-2 w-2 rounded-[999px] ${STATUS_DOT[s]}`} aria-hidden="true" />
                  {STATUS_LABELS[s]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="e-ocasioes" className={LABEL}>
            Datas comemorativas do dia
          </label>
          <p className={FIELD_HINT}>Uma por linha.</p>
          <textarea
            id="e-ocasioes"
            className={cn(INPUT, TEXTAREA_SHORT)}
            rows={3}
            value={ocasioes}
            placeholder="Ex.: Dia do professor"
            onChange={(e) => setOcasioes(e.target.value)}
          />
        </div>

        <div>
          <div className={CAPTION_HEAD}>
            <label htmlFor="e-objetivo" className={LABEL_PLAIN}>
              Objetivo do post
            </label>
            <span className={COUNTER}>
              {objetivo.length}/{ENTRY_LIMITS.objetivo}
            </span>
          </div>
          <input
            id="e-objetivo"
            className={INPUT}
            type="text"
            maxLength={ENTRY_LIMITS.objetivo}
            value={objetivo}
            placeholder="Ex.: postar para engajamento"
            onChange={(e) => setObjetivo(e.target.value)}
          />
        </div>

        <div>
          <div className={CAPTION_HEAD}>
            <label htmlFor="e-detalhes" className={LABEL_PLAIN}>
              Detalhes para a IA <span className="font-medium text-muted">(opcional)</span>
            </label>
            <span className={COUNTER}>
              {detalhes.length}/{ENTRY_LIMITS.detalhes}
            </span>
          </div>
          <p className={FIELD_HINT}>O que é o produto da campanha, o que destacar e o que não falar.</p>
          <textarea
            id="e-detalhes"
            className={cn(INPUT, TEXTAREA_SHORT)}
            rows={3}
            maxLength={ENTRY_LIMITS.detalhes}
            value={detalhes}
            onChange={(e) => setDetalhes(e.target.value)}
          />
        </div>

        {entry && hasPost && entry.status !== 'postado' && <PublicationRequest date={entry.date} slot={entry.slot} />}
      </div>
    </Modal>
  );
}

function ImportDialog({
  defaultYear,
  existingKeys,
  onImport,
  onClose
}: {
  defaultYear: number;
  existingKeys: Set<string>;
  onImport: (entries: CalendarEntry[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [year, setYear] = useState(String(defaultYear));

  const parsed = useMemo(() => {
    const y = Number(year);
    if (!text.trim() || !Number.isInteger(y) || y < 2000 || y > 2100) return null;
    return parseCalendarText(text, y);
  }, [text, year]);

  const replaced = parsed ? parsed.entries.filter((e) => existingKeys.has(entryKey(e.date, e.slot))).length : 0;

  return (
    <Modal
      title="Importar dias de um texto"
      description="Cole a lista do mês e confira o resultado antes de importar. Uma data repetida vira o 2º post do dia."
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <button
            type="button"
            className={btn('primary', MODAL_BTN_PRIMARY)}
            disabled={!parsed || parsed.entries.length === 0}
            onClick={() => parsed && onImport(parsed.entries)}
          >
            {parsed && parsed.entries.length > 0 ? `Importar ${parsed.entries.length} dias` : 'Importar'}
          </button>
        </>
      }
    >
      <div className={FIELDS}>
        <div>
          <label htmlFor="i-text" className={LABEL}>
            Texto do calendário
          </label>
          <p className={FIELD_HINT}>
            Cada dia começa com a data, como &ldquo;15 de outubro&rdquo;. Depois de <code className={MONO}>-&gt;</code> vem o
            objetivo, e as datas comemorativas ficam nas linhas de baixo.
          </p>
          <textarea
            id="i-text"
            className={cn(INPUT, TEXTAREA, MONO)}
            rows={9}
            value={text}
            placeholder={'15 de outubro -> postar para engajamento\nDia do professor\n\n16 de outubro -> vínculo com nossa empresa\nDia da ciência e tecnologia'}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="i-year" className={LABEL}>
            Ano
          </label>
          <input
            id="i-year"
            className={cn(INPUT, 'block max-w-[8rem]')}
            type="number"
            min={2000}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
          <p className={HINT}>O texto não traz o ano, então ele vem daqui.</p>
        </div>

        {parsed && parsed.entries.length > 0 && (
          <div>
            <h3 className={LABEL_PLAIN}>O que será importado ({parsed.entries.length})</h3>
            <ul className="flex flex-col gap-2 mt-2 max-h-[260px] overflow-y-auto">
              {parsed.entries.map((e) => (
                <li
                  key={entryKey(e.date, e.slot)}
                  className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-start gap-x-3.5 gap-y-1 px-3 py-2.5 border border-line rounded-lg bg-surface [@media(max-width:519px)]:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <strong>
                    {formatDay(e.date)}
                    {e.slot > 1 && <small className="block mt-0.5 text-[0.75rem] font-[650] text-muted">{ordinal(e.slot)} post</small>}
                  </strong>
                  <div className="grid gap-px min-w-0 [@media(max-width:519px)]:col-[1/-1]">
                    <span>{e.objetivo || 'Sem objetivo informado'}</span>
                    <small className="text-muted">{e.ocasioes.join(', ') || 'Sem datas comemorativas'}</small>
                  </div>
                  {existingKeys.has(entryKey(e.date, e.slot)) && (
                    <em className="px-2 py-px rounded-[999px] bg-danger-wash text-danger text-[0.8125rem] not-italic font-[650]">Substitui</em>
                  )}
                </li>
              ))}
            </ul>
            {replaced > 0 && (
              <p className={HINT}>
                {replaced} {replaced === 1 ? 'dia já existe e será substituído' : 'dias já existem e serão substituídos'}.
              </p>
            )}
          </div>
        )}

        {parsed && parsed.problems.length > 0 && (
          <div className={CALLOUT} role="note">
            <strong>Avisos</strong>
            <ul className="mt-1.5 pl-5 list-disc">
              {parsed.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {parsed && parsed.entries.length === 0 && (
          <p className={HINT}>Não encontrei nenhuma data nesse texto. Cada dia precisa começar com algo como &ldquo;15 de outubro&rdquo;.</p>
        )}
      </div>
    </Modal>
  );
}

function ViewPostDialog({
  entry,
  post,
  ofDay,
  onClose
}: {
  entry: CalendarEntry | undefined;
  post: PostView;
  /** Quantos posts o dia tem. */
  ofDay: number;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const format = getFormat(post.formatId);
  const publishRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (publishing) publishRef.current?.scrollIntoView({ block: 'nearest' });
  }, [publishing]);

  // Agendar e cancelar mudam a situação no servidor: ao fechar, o calendário é lido de novo
  useEffect(() => {
    if (!publishing) return;
    return () => void calendarStore.refresh();
  }, [publishing]);

  async function deleteSaved() {
    setDeleting(true);
    setError(null);
    const schedule = await lookupSchedule(post.date, post.slot, entry?.status);
    if (!(await confirmDialog({ title: 'Excluir o post?', text: deletePostWarning(schedule), confirmLabel: 'Excluir', danger: true }))) {
      setDeleting(false);
      return;
    }
    try {
      await apiJson(`/api/posts/${post.date}?slot=${post.slot}`, jsonRequest('DELETE'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível excluir o post.');
      setDeleting(false);
      return;
    }
    await calendarStore.refresh();
    const current = calendarStore.getSnapshot().data.find((e) => e.date === post.date && e.slot === post.slot);
    // Sem a arte, o dia volta a "A fazer"
    if (current && (current.status === 'gerado' || (schedule && current.status === 'agendado'))) await setEntryStatus(current, 'pendente');
    onClose();
    await postsStore.refresh();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(post.legenda);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal
      title={`Post de ${formatDay(post.date)}${ofDay > 1 ? `, ${ordinal(post.slot)} do dia` : ''}`}
      description={`Gerado em ${new Date(post.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn('danger', MODAL_BTN)} disabled={deleting} onClick={() => void deleteSaved()}>
            Excluir post
          </button>
          <span className="flex-1" />
          <GenerateLink className={btn('quiet', MODAL_BTN)} date={post.date} slot={post.slot} status={entry?.status}>
            Gerar de novo
          </GenerateLink>
          {publishing ? (
            <button type="button" className={btn('quiet', MODAL_BTN)} onClick={onClose}>
              Fechar
            </button>
          ) : (
            <button type="button" className={btn('primary', MODAL_BTN_PRIMARY)} onClick={() => setPublishing(true)}>
              Publicar ou agendar
            </button>
          )}
        </>
      }
    >
      {error && (
        <p role="alert" className={ERROR} ref={showNode}>
          {error}
        </p>
      )}
      <div className="grid gap-5 min-[700px]:grid-cols-[minmax(0,300px)_minmax(0,1fr)] min-[700px]:items-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="w-full max-h-[60vh] border border-line rounded-[10px] object-contain bg-accent-wash" src={post.imageUrl} alt={`Arte do post: ${post.titulo}`} />
        <div className="flex flex-col gap-3">
          {post.imageWarning && (
            <p className={CALLOUT} role="note">
              <strong>Foto de fundo é um placeholder.</strong> {post.imageWarning}
            </p>
          )}
          <dl className="grid gap-1.5">
            {format && (
              <div className="flex gap-2 text-[0.9375rem]">
                <dt className="min-w-[4.5rem] text-muted">Formato</dt>
                <dd className="font-semibold">
                  {format.label}, {format.width} × {format.height}
                </dd>
              </div>
            )}
            <div className="flex gap-2 text-[0.9375rem]">
              <dt className="min-w-[4.5rem] text-muted">Layout</dt>
              <dd className="font-semibold">{LAYOUT_LABELS[post.layout]}</dd>
            </div>
          </dl>
          <div className={CAPTION_HEAD}>
            <span className={LABEL_PLAIN}>Legenda</span>
            <button type="button" className={btn('quiet', BTN_SMALL, copied && 'border-ok bg-ok-wash text-ok')} onClick={copy}>
              {copied ? 'Copiado' : 'Copiar legenda'}
            </button>
          </div>
          <textarea className={cn(INPUT, TEXTAREA)} rows={10} readOnly value={post.legenda} aria-label="Legenda do post" />
          <div className={ACTIONS}>
            <a className={btn('primary', ACTION_BTN)} href={post.imageUrl} download={`post-${post.formatId}-${post.date}${post.slot > 1 ? `-${post.slot}` : ''}.png`}>
              Baixar PNG
            </a>
          </div>
          {entry && entry.status !== 'postado' && (
            <div className="pt-3 border-t border-line">
              <p className="text-[0.875rem] text-muted">Já cuidou disso por fora? Os botões abaixo só marcam o calendário, não publicam nada.</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {needsWork(entry.status) && (
                  <button type="button" className={btn('quiet', BTN_SMALL, TOUCH)} onClick={() => void setEntryStatus(entry, 'agendado')}>
                    Só marcar como agendado
                  </button>
                )}
                <button type="button" className={btn('quiet', BTN_SMALL, TOUCH)} onClick={() => void setEntryStatus(entry, 'postado')}>
                  Só marcar como postado
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {publishing && (
        <div className="mt-5" ref={publishRef}>
          <PublishBlock key={entryKey(post.date, post.slot)} date={post.date} slot={post.slot} formatId={post.formatId} caption={post.legenda} />
        </div>
      )}
    </Modal>
  );
}

function EntryCard({
  entry,
  ofDay,
  today,
  post,
  wanted,
  onEdit,
  onView
}: {
  entry: CalendarEntry;
  /** Quantos posts o dia tem. */
  ofDay: number;
  today: string;
  post: PostView | undefined;
  /** O primeiro post do dia que veio no endereço: fica destacado. */
  wanted: boolean;
  onEdit: (entry: CalendarEntry) => void;
  onView: (key: string) => void;
}) {
  const p = parseISO(entry.date);
  const isToday = entry.date === today;
  const late = entry.date < today && entry.status === 'pendente';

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
          <GenerateLink className={btn(post ? 'quiet' : 'primary', BTN_SMALL, TOUCH)} date={entry.date} slot={entry.slot} status={entry.status}>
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
