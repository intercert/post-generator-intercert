'use client';

// Sugestões do Estrategista no Calendário. O agente só SUGERE (AD-8): cada cartão é decidido pelo dono (Aprovar, Editar e
// aprovar ou Recusar), e aprovar cria só um rascunho no calendário, que leva ao Criar post como as outras entradas.
import { usePrepare, usePrepareItems } from '@/hooks/use-prepare';
import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { COUNT_DEFAULT, COUNT_MAX, COUNT_MIN, PROPOSAL_LIMITS, SUGGESTION_FORMATS, SUGGESTION_FORMAT_LABELS, normalizeFormat } from '@/lib/agents/suggestion-format';
import { entryFromSuggestion, type SuggestionEdit, type SuggestionView } from '@/lib/agents/suggestions';
import {
  MAX_POSTS_PER_DAY,
  MONTH_NAMES,
  byDateAndSlot,
  entryKey,
  isDateMarker,
  formatDay,
  isValidDate,
  parseSlot,
  weekdayOf
} from '@/lib/calendar';
import { calendarStore } from '@/hooks/use-calendar';
import { BTN_SMALL, CARD, ERROR, EYEBROW, FIELDS, HINT, INPUT, INPUT_DATE, INPUT_SMALL, LABEL, MODAL_BTN, MODAL_BTN_PRIMARY, NOTICE_OK, btn } from '@/styles/conta';
import { cn } from '@/lib/utils';
import { decideSuggestion, fetchSuggestions, requestPlan } from '../../strategist-client';
import GenerateLink from '../GenerateLink';
import type { Load, Plan, StrategistPanelProps, EditDialogProps } from './types';

const STEPS = ['Lendo a marca e o calendário', 'Analisando os últimos posts e stories do Instagram', 'Montando a pauta com a IA (pode levar um minuto)', 'Conferindo datas e dias livres'];
/** Passa para a etapa seguinte a cada tantos segundos enquanto espera; a última só termina com a resposta. */
const STEP_SECONDS = 6;
const LAST_WAITING_STEP = 2;

const STRAT_ACTIONS = 'flex flex-wrap gap-2 mt-auto pt-1';

const pad = (n: number) => String(n).padStart(2, '0');

function EditDialog({
  suggestion,
  busy,
  onSubmit,
  onClose
}: EditDialogProps) {
  const [tema, setTema] = useState(suggestion.tema);
  const [formato, setFormato] = useState(suggestion.formato);
  const [objetivo, setObjetivo] = useState(suggestion.objetivo);
  const [date, setDate] = useState(suggestion.date);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const full = isValidDate(date) && busy(date) >= MAX_POSTS_PER_DAY;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const format = normalizeFormat(formato);
    if (!tema.trim()) return setError('Escreva o tema do post.');
    if (!objetivo.trim()) return setError('Escreva o objetivo do post.');
    if (!format) return setError('Escolha um formato.');
    if (!isValidDate(date)) return setError('Escolha uma data válida.');
    if (full) return setError(`${formatDay(date)} já tem ${MAX_POSTS_PER_DAY} posts. Escolha outro dia.`);
    setSaving(true);
    setError(null);
    const message = await onSubmit({ tema, formato: format, objetivo, date });
    setSaving(false);
    if (message) setError(message);
  }

  return (
    <Modal
      title="Editar e aprovar"
      description="Ajuste o que quiser. Ao aprovar, o post entra no calendário e a arte com a legenda é gerada em seguida."
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span className="flex-1" />
          <button type="button" className={btn('quiet', MODAL_BTN)} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={btn('primary', MODAL_BTN_PRIMARY)} disabled={saving}>
            {saving ? 'Aprovando…' : 'Aprovar com as edições'}
          </button>
        </>
      }
    >
      <div className={FIELDS}>
        {error && (
          <p role="alert" className={ERROR}>
            {error}
          </p>
        )}
        <div>
          <label htmlFor="s-tema" className={LABEL}>
            Tema
          </label>
          <input id="s-tema" className={INPUT} type="text" maxLength={PROPOSAL_LIMITS.tema} value={tema} onChange={(e) => setTema(e.target.value)} />
        </div>
        <div>
          <label htmlFor="s-formato" className={LABEL}>
            Formato
          </label>
          <select id="s-formato" className={INPUT} value={formato} onChange={(e) => setFormato(normalizeFormat(e.target.value) ?? formato)}>
            {SUGGESTION_FORMATS.map((f) => (
              <option key={f} value={f}>
                {SUGGESTION_FORMAT_LABELS[f]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="s-objetivo" className={LABEL}>
            Objetivo
          </label>
          <input id="s-objetivo" className={INPUT} type="text" maxLength={PROPOSAL_LIMITS.objetivo} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} />
        </div>
        <div>
          <label htmlFor="s-date" className={LABEL}>
            Data da postagem
          </label>
          <input id="s-date" className={cn(INPUT, INPUT_DATE)} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {full && <p className={HINT}>Este dia já tem {MAX_POSTS_PER_DAY} posts no calendário. Escolha outro.</p>}
        </div>
      </div>
    </Modal>
  );
}

export default function StrategistPanel({ year, month, entries }: StrategistPanelProps) {
  const monthKey = `${year}-${pad(month + 1)}`;
  const monthName = MONTH_NAMES[month];

  const [loaded, setLoaded] = useState<Load | null>(null);
  const [loadError, setLoadError] = useState<{ month: string; message: string } | null>(null);
  const [plan, setPlan] = useState<Plan>({ status: 'idle' });
  const [count, setCount] = useState(COUNT_DEFAULT);
  const [perDay, setPerDay] = useState(2);
  const prepare = usePrepare();
  const preparing = usePrepareItems();
  const [working, setWorking] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<SuggestionView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // As sugestões do mês que a tela mostra; trocar de mês busca as daquele mês
  useEffect(() => {
    const controller = new AbortController();
    fetchSuggestions(monthKey, controller.signal)
      .then((items) => setLoaded({ month: monthKey, items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError({ month: monthKey, message: error instanceof Error ? error.message : 'Não foi possível carregar as sugestões.' });
      });
    return () => controller.abort();
  }, [monthKey]);

  // As etapas da espera: a IA demora, então a tela mostra por onde o pedido anda
  const running = plan.status === 'running';
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setPlan((current) => (current.status === 'running' && current.step < LAST_WAITING_STEP ? { status: 'running', step: current.step + 1 } : current));
    }, STEP_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [running]);

  const items = loaded?.month === monthKey ? loaded.items : null;
  const failure = loadError?.month === monthKey ? loadError.message : null;
  const loading = items === null && failure === null;

  // Só a rodada mais nova aparece; as de pedidos antigos ficam no banco
  const batch = useMemo(() => {
    if (!items || items.length === 0) return [];
    const latest = items[0].batchId;
    return items.filter((s) => s.batchId === latest).sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot);
  }, [items]);
  const waiting = batch.filter((s) => s.status === 'sugerida').length;

  const busy = (date: string) => entries.filter((e) => e.date === date && !isDateMarker(e)).length;

  function replace(updated: SuggestionView) {
    setLoaded((current) => (current ? { ...current, items: current.items.map((s) => (s.id === updated.id ? updated : s)) } : current));
  }

  async function ask() {
    setPlan({ status: 'running', step: 0 });
    setNotice(null);
    try {
      const result = await requestPlan(monthKey, count, perDay);
      setLoaded((current) => ({ month: monthKey, items: [...result.sugestoes, ...(current?.month === monthKey ? current.items : [])] }));
      setLoadError(null);
      setCardErrors({});
      setPlan({ status: 'idle' });
      const dropped = result.descartadas > 0 ? ` ${result.descartadas} ${result.descartadas === 1 ? 'proposta foi descartada' : 'propostas foram descartadas'} por data ou tema que não servia.` : '';
      const { posts = 0, stories = 0 } = result.lidos ?? {};
      const read = posts + stories > 0 ? ` Analisei ${posts} posts e ${stories} stories do Instagram.` : ' Não encontrei posts do Instagram para analisar; confira a conexão da conta.';
      setNotice(`${result.sugestoes.length} ${result.sugestoes.length === 1 ? 'sugestão nova' : 'sugestões novas'} para ${monthName}.${read}${dropped}`);
    } catch (error) {
      setPlan({ status: 'error', message: error instanceof Error ? error.message : 'Não foi possível montar a pauta.' });
    }
  }

  /** Se o dia está na fila: o botão "Gerar post" some para não gastar IA duas vezes. */
  const inQueue = (s: SuggestionView) => preparing.some((i) => i.date === s.date && i.slot === parseSlot(s.slot) && (i.status === 'na-fila' || i.status === 'preparando'));

  /** Decide uma sugestão; devolve a mensagem de erro, ou null se deu certo. Aprovada, a entrada aparece no calendário na hora. */
  async function decide(
    s: SuggestionView,
    body: { acao: 'aprovar'; edicao?: SuggestionEdit } | { acao: 'recusar' }
  ): Promise<string | null> {
    setWorking(s.id);
    setCardErrors((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== s.id)));
    try {
      const updated = await decideSuggestion(s.id, body);
      replace(updated);
      if (updated.status === 'aprovada') {
        const slot = parseSlot(updated.slot);
        if (slot) {
          const entry = entryFromSuggestion(updated, updated.date, slot);
          calendarStore.set((list) => [...list.filter((e) => entryKey(e.date, e.slot) !== entryKey(entry.date, entry.slot)), entry].sort(byDateAndSlot));
          prepare(entry);
        }
        void calendarStore.refresh();
        setNotice(`${formatDay(updated.date)} está sendo preparado. O sino avisa quando ficar pronto; mantenha o sistema aberto.`);
      }
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível salvar a decisão.';
      setCardErrors((current) => ({ ...current, [s.id]: message }));
      void calendarStore.refresh();
      return message;
    } finally {
      setWorking(null);
    }
  }

  return (
    <section className={`${CARD} flex flex-col gap-4 mb-6`} aria-labelledby="strat-title">
      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div>
          <p className={EYEBROW}>Estrategista</p>
          <h2 id="strat-title" className="font-display text-[1.15rem]">
            Sugestões do Estrategista
          </h2>
          <p className="mt-1 max-w-[62ch] text-[0.875rem] text-muted">
            Ele lê a marca, o calendário e os últimos 30 posts e stories do Instagram e propõe a pauta de {monthName}, com feed, carrossel, reel e story. Nada entra no calendário
            sem a sua aprovação.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="inline-flex items-center gap-2 text-[0.875rem] text-muted">
            Quantidade
            <select className={cn(INPUT, INPUT_SMALL)} value={count} disabled={running} onChange={(e) => setCount(Number(e.target.value))}>
              {Array.from({ length: COUNT_MAX - COUNT_MIN + 1 }, (_, i) => COUNT_MIN + i).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-[0.875rem] text-muted">
            Por dia
            <select className={cn(INPUT, INPUT_SMALL)} value={perDay} disabled={running} onChange={(e) => setPerDay(Number(e.target.value))}>
              <option value={1}>1 post</option>
              <option value={2}>até 2</option>
            </select>
          </label>
          <button type="button" className={btn('primary')} onClick={() => void ask()} disabled={running}>
            {running ? 'Montando a pauta…' : 'Pedir a pauta do mês'}
          </button>
        </div>
      </div>

      {running && (
        <ol className="flex flex-col gap-2 p-4 border border-dashed border-line-strong rounded-(--radius-control) bg-surface-high" role="status" aria-live="polite" aria-label="Andamento da pauta">
          {STEPS.map((label, i) => {
            const step = plan.status === 'running' ? plan.step : 0;
            const state = i < step ? 'done' : i === step ? 'now' : 'pending';
            return (
              <li key={label} className="flex items-center gap-2.5 text-muted data-[state=done]:text-ink data-[state=now]:text-ink data-[state=now]:font-[650]" data-state={state}>
                <span className="inline-grid place-items-center w-[1.1em] flex-none" aria-hidden="true">
                  {state === 'done' ? '✓' : state === 'now' ? <span className="h-[1em] w-[1em] rounded-[50%] border-2 border-current border-r-transparent motion-safe:animate-[spin_0.8s_linear_infinite]" /> : '·'}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      )}

      {plan.status === 'error' && (
        <p role="alert" className={ERROR}>
          {plan.message}
        </p>
      )}
      {notice && !running && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}

      {loading && !running && <p className={HINT} role="status">Carregando as sugestões de {monthName}…</p>}
      {failure && (
        <p role="alert" className={ERROR}>
          {failure}
        </p>
      )}

      {items && batch.length === 0 && !running && (
        <div className="p-5 border border-dashed border-line rounded-(--radius-control) text-muted">
          <p>
            <strong className="text-ink">Nenhuma sugestão para {monthName} ainda.</strong> Peça a pauta do mês e decida cada sugestão aqui.
          </p>
        </div>
      )}

      {batch.length > 0 && (
        <>
          <p className="text-[0.8125rem] text-muted" role="status">
            {waiting === 0 ? 'Você já decidiu todas as sugestões desta rodada.' : `${waiting} ${waiting === 1 ? 'sugestão espera' : 'sugestões esperam'} a sua decisão.`}
          </p>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3" aria-label={`Sugestões do Estrategista para ${monthName}`}>
            {batch.map((s) => {
              const full = s.status === 'sugerida' && busy(s.date) >= MAX_POSTS_PER_DAY;
              const disabled = working !== null;
              return (
                <li
                  key={s.id}
                  className="flex flex-col gap-2.5 min-w-0 p-4 border border-line rounded-(--radius-control) bg-surface-high data-[status=aprovada]:border-[color-mix(in_srgb,var(--ok)_45%,var(--line))] data-[status=recusada]:opacity-60"
                  data-status={s.status}
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <span className="font-mono text-[0.8125rem] font-[650] text-ink">
                      {formatDay(s.date)} · {weekdayOf(s.date)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-[999px] bg-accent-wash text-accent-text text-[0.75rem] font-bold">{SUGGESTION_FORMAT_LABELS[s.formato]}</span>
                    {s.status !== 'sugerida' && (
                      <span
                        className="ml-auto px-2.5 py-0.5 rounded-[999px] text-[0.75rem] font-bold data-[status=aprovada]:bg-ok-wash data-[status=aprovada]:text-ok data-[status=recusada]:bg-surface-variant data-[status=recusada]:text-muted"
                        data-status={s.status}
                      >
                        {s.status === 'aprovada' ? '✓ Aprovada' : 'Recusada'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-[1.02rem] leading-[1.3] [overflow-wrap:anywhere]">{s.tema}</h3>
                  {s.ocasiao && <p className="text-[0.8rem] text-warn-text">{s.ocasiao}</p>}
                  <p className="text-[0.9rem]">
                    <strong>Objetivo:</strong> {s.objetivo}
                  </p>
                  <p className="text-[0.85rem] text-muted">{s.justificativa}</p>

                  {full && (
                    <p className="px-2.5 py-2 border-l-[3px] border-warn rounded-[4px] bg-warn-wash text-warn-text text-[0.8125rem] font-semibold" role="status">
                      Dia ocupado: {formatDay(s.date)} já tem {MAX_POSTS_PER_DAY} posts no calendário. Use “Editar e aprovar” para escolher outro dia.
                    </p>
                  )}
                  {cardErrors[s.id] && (
                    <p className="px-2.5 py-2 border-l-[3px] border-danger rounded-[4px] bg-danger-wash text-danger text-[0.8125rem] font-semibold" role="alert">
                      {cardErrors[s.id]}
                    </p>
                  )}

                  {s.status === 'sugerida' && (
                    <div className={STRAT_ACTIONS}>
                      <button
                        type="button"
                        className={btn('primary', BTN_SMALL)}
                        disabled={disabled || full}
                        aria-label={`Aprovar a sugestão de ${formatDay(s.date)}`}
                        onClick={() => void decide(s, { acao: 'aprovar' })}
                      >
                        {working === s.id ? 'Salvando…' : 'Aprovar e preparar'}
                      </button>
                      <button type="button" className={btn('quiet', BTN_SMALL)} disabled={disabled} aria-label={`Editar e aprovar a sugestão de ${formatDay(s.date)}`} onClick={() => setEditing(s)}>
                        Editar e aprovar
                      </button>
                      <button type="button" className={btn('quiet', BTN_SMALL)} disabled={disabled} aria-label={`Recusar a sugestão de ${formatDay(s.date)}`} onClick={() => void decide(s, { acao: 'recusar' })}>
                        Recusar
                      </button>
                    </div>
                  )}
                  {s.status === 'aprovada' && inQueue(s) && <p className={HINT}>Preparando a arte…</p>}
                  {s.status === 'aprovada' && !inQueue(s) && (
                    <div className={STRAT_ACTIONS}>
                      <GenerateLink className={btn('primary', BTN_SMALL)} date={s.date} slot={parseSlot(s.slot) ?? 1}>
                        Gerar post
                      </GenerateLink>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {editing && (
        <EditDialog
          key={editing.id}
          suggestion={editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSubmit={async (edit) => {
            const message = await decide(editing, { acao: 'aprovar', edicao: edit });
            if (!message) setEditing(null);
            return message;
          }}
        />
      )}
    </section>
  );
}
