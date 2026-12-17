'use client';

// Sugestões do Estrategista no Calendário. O agente só SUGERE (AD-8): cada cartão é decidido pelo dono (Aprovar, Editar e
// aprovar ou Recusar), e aprovar cria só um rascunho no calendário, que leva ao Criar post como as outras entradas.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/Modal';
import { COUNT_DEFAULT, COUNT_MAX, COUNT_MIN, PROPOSAL_LIMITS, SUGGESTION_FORMATS, SUGGESTION_FORMAT_LABELS, normalizeFormat } from '@/lib/agents/suggestion-format';
import { entryFromSuggestion, type SuggestionEdit, type SuggestionView } from '@/lib/agents/suggestions';
import { MAX_POSTS_PER_DAY, MONTH_NAMES, byDateAndSlot, entryKey, formatDay, isValidDate, parseSlot, weekdayOf, type CalendarEntry } from '@/lib/calendar';
import { calendarStore } from '@/lib/use-calendar';
import { decideSuggestion, fetchSuggestions, requestPlan } from './strategist-client';
import './estrategista.css';

const STEPS = ['Lendo a marca e o calendário', 'Olhando o que funcionou nos seus posts', 'Montando a pauta com a IA (pode levar um minuto)', 'Conferindo datas e dias livres'];
/** Passa para a etapa seguinte a cada tantos segundos enquanto espera; a última só termina com a resposta. */
const STEP_SECONDS = 6;
const LAST_WAITING_STEP = 2;

const pad = (n: number) => String(n).padStart(2, '0');

type Load = { month: string; items: SuggestionView[] };
type Plan = { status: 'idle' } | { status: 'running'; step: number } | { status: 'error'; message: string };

interface Props {
  year: number;
  /** 0 a 11. */
  month: number;
  entries: readonly CalendarEntry[];
}

function EditDialog({
  suggestion,
  busy,
  onSubmit,
  onClose
}: {
  suggestion: SuggestionView;
  /** Quantos posts o calendário já tem numa data. */
  busy: (date: string) => number;
  onSubmit: (edit: SuggestionEdit) => Promise<string | null>;
  onClose: () => void;
}) {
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
      description="Ajuste o que quiser. Ao aprovar, o post entra no calendário como rascunho, pronto para gerar."
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Aprovando…' : 'Aprovar com as edições'}
          </button>
        </>
      }
    >
      <div className="fields">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="field">
          <label htmlFor="s-tema" className="label">
            Tema
          </label>
          <input id="s-tema" className="input" type="text" maxLength={PROPOSAL_LIMITS.tema} value={tema} onChange={(e) => setTema(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="s-formato" className="label">
            Formato
          </label>
          <select id="s-formato" className="input" value={formato} onChange={(e) => setFormato(normalizeFormat(e.target.value) ?? formato)}>
            {SUGGESTION_FORMATS.map((f) => (
              <option key={f} value={f}>
                {SUGGESTION_FORMAT_LABELS[f]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="s-objetivo" className="label">
            Objetivo
          </label>
          <input id="s-objetivo" className="input" type="text" maxLength={PROPOSAL_LIMITS.objetivo} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="s-date" className="label">
            Data da postagem
          </label>
          <input id="s-date" className="input input-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {full && <p className="hint">Este dia já tem {MAX_POSTS_PER_DAY} posts no calendário. Escolha outro.</p>}
        </div>
      </div>
    </Modal>
  );
}

export default function StrategistPanel({ year, month, entries }: Props) {
  const monthKey = `${year}-${pad(month + 1)}`;
  const monthName = MONTH_NAMES[month];

  const [loaded, setLoaded] = useState<Load | null>(null);
  const [loadError, setLoadError] = useState<{ month: string; message: string } | null>(null);
  const [plan, setPlan] = useState<Plan>({ status: 'idle' });
  const [count, setCount] = useState(COUNT_DEFAULT);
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

  const busy = (date: string) => entries.filter((e) => e.date === date).length;

  function replace(updated: SuggestionView) {
    setLoaded((current) => (current ? { ...current, items: current.items.map((s) => (s.id === updated.id ? updated : s)) } : current));
  }

  async function ask() {
    setPlan({ status: 'running', step: 0 });
    setNotice(null);
    try {
      const result = await requestPlan(monthKey, count);
      setLoaded((current) => ({ month: monthKey, items: [...result.sugestoes, ...(current?.month === monthKey ? current.items : [])] }));
      setLoadError(null);
      setCardErrors({});
      setPlan({ status: 'idle' });
      const dropped = result.descartadas > 0 ? ` ${result.descartadas} ${result.descartadas === 1 ? 'proposta foi descartada' : 'propostas foram descartadas'} por data ou tema que não servia.` : '';
      setNotice(`${result.sugestoes.length} ${result.sugestoes.length === 1 ? 'sugestão nova' : 'sugestões novas'} para ${monthName}.${dropped}`);
    } catch (error) {
      setPlan({ status: 'error', message: error instanceof Error ? error.message : 'Não foi possível montar a pauta.' });
    }
  }

  /** Decide uma sugestão; devolve a mensagem de erro, ou null se deu certo. Aprovada, a entrada aparece no calendário na hora. */
  async function decide(s: SuggestionView, body: { acao: 'aprovar'; edicao?: SuggestionEdit } | { acao: 'recusar' }): Promise<string | null> {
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
        }
        void calendarStore.refresh();
        setNotice(`${formatDay(updated.date)} entrou no calendário como rascunho.`);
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
    <section className="card strat" aria-labelledby="strat-title">
      <div className="strat-head">
        <div>
          <p className="eyebrow">Estrategista</p>
          <h2 id="strat-title">Sugestões do Estrategista</h2>
          <p className="hint">
            Ele lê a marca, o calendário e o que mais funcionou nos seus posts e propõe a pauta de {monthName}. Nada entra no calendário
            sem a sua aprovação.
          </p>
        </div>
        <div className="strat-ask">
          <label className="strat-count">
            Quantidade
            <select className="input input-small" value={count} disabled={running} onChange={(e) => setCount(Number(e.target.value))}>
              {Array.from({ length: COUNT_MAX - COUNT_MIN + 1 }, (_, i) => COUNT_MIN + i).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={() => void ask()} disabled={running}>
            {running ? 'Montando a pauta…' : 'Pedir a pauta do mês'}
          </button>
        </div>
      </div>

      {running && (
        <ol className="strat-steps" role="status" aria-live="polite" aria-label="Andamento da pauta">
          {STEPS.map((label, i) => {
            const step = plan.status === 'running' ? plan.step : 0;
            const state = i < step ? 'done' : i === step ? 'now' : 'pending';
            return (
              <li key={label} data-state={state}>
                <span className="step-mark" aria-hidden="true">
                  {state === 'done' ? '✓' : state === 'now' ? <span className="spinner" /> : '·'}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      )}

      {plan.status === 'error' && (
        <p role="alert" className="error">
          {plan.message}
        </p>
      )}
      {notice && !running && (
        <p className="notice-ok" role="status">
          {notice}
        </p>
      )}

      {loading && !running && <p className="hint" role="status">Carregando as sugestões de {monthName}…</p>}
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}

      {items && batch.length === 0 && !running && (
        <div className="strat-empty">
          <p>
            <strong>Nenhuma sugestão para {monthName} ainda.</strong> Peça a pauta do mês e decida cada sugestão aqui.
          </p>
        </div>
      )}

      {batch.length > 0 && (
        <>
          <p className="strat-foot" role="status">
            {waiting === 0 ? 'Você já decidiu todas as sugestões desta rodada.' : `${waiting} ${waiting === 1 ? 'sugestão espera' : 'sugestões esperam'} a sua decisão.`}
          </p>
          <ul className="strat-list" aria-label={`Sugestões do Estrategista para ${monthName}`}>
            {batch.map((s) => {
              const full = s.status === 'sugerida' && busy(s.date) >= MAX_POSTS_PER_DAY;
              const disabled = working !== null;
              return (
                <li key={s.id} className="strat-card" data-status={s.status}>
                  <div className="strat-card-top">
                    <span className="strat-date">
                      {formatDay(s.date)} · {weekdayOf(s.date)}
                    </span>
                    <span className="strat-format">{SUGGESTION_FORMAT_LABELS[s.formato]}</span>
                    {s.status !== 'sugerida' && (
                      <span className="strat-state" data-status={s.status}>
                        {s.status === 'aprovada' ? '✓ Aprovada' : 'Recusada'}
                      </span>
                    )}
                  </div>
                  <h3 className="strat-tema">{s.tema}</h3>
                  {s.ocasiao && <p className="strat-occasion">{s.ocasiao}</p>}
                  <p className="strat-goal">
                    <strong>Objetivo:</strong> {s.objetivo}
                  </p>
                  <p className="strat-why">{s.justificativa}</p>

                  {full && (
                    <p className="strat-busy" role="status">
                      Dia ocupado: {formatDay(s.date)} já tem {MAX_POSTS_PER_DAY} posts no calendário. Use “Editar e aprovar” para escolher outro dia.
                    </p>
                  )}
                  {cardErrors[s.id] && (
                    <p className="strat-error" role="alert">
                      {cardErrors[s.id]}
                    </p>
                  )}

                  {s.status === 'sugerida' && (
                    <div className="strat-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        disabled={disabled || full}
                        aria-label={`Aprovar a sugestão de ${formatDay(s.date)}`}
                        onClick={() => void decide(s, { acao: 'aprovar' })}
                      >
                        {working === s.id ? 'Salvando…' : 'Aprovar'}
                      </button>
                      <button type="button" className="btn btn-quiet btn-small" disabled={disabled} aria-label={`Editar e aprovar a sugestão de ${formatDay(s.date)}`} onClick={() => setEditing(s)}>
                        Editar e aprovar
                      </button>
                      <button type="button" className="btn btn-quiet btn-small" disabled={disabled} aria-label={`Recusar a sugestão de ${formatDay(s.date)}`} onClick={() => void decide(s, { acao: 'recusar' })}>
                        Recusar
                      </button>
                    </div>
                  )}
                  {s.status === 'aprovada' && (
                    <div className="strat-actions">
                      <Link className="btn btn-primary btn-small" href={`/?data=${s.date}&pos=${s.slot}&auto=1`}>
                        Gerar post
                      </Link>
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
