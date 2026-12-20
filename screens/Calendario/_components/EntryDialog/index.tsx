'use client';

import { useState } from 'react';
import {
  ERROR,
  FIELDS,
  FIELD_HINT,
  HINT,
  INPUT,
  INPUT_DATE,
  LABEL,
  MODAL_BTN,
  MODAL_BTN_PRIMARY,
  PICK,
  PICK_INPUT,
  FACE,
  FACE_PILL,
  btn
} from '@/styles/conta';
import Modal from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  ENTRY_LIMITS,
  ENTRY_STATUSES,
  MAX_POSTS_PER_DAY,
  STATUS_LABELS,
  formatDay,
  freeSlot,
  isValidDate,
  parseISO,
  type EntryStatus
} from '@/lib/calendar';
import PublicationRequest from '../PublicationRequest';
import { LABEL_PLAIN, CAPTION_HEAD, entryLabel, ordinal, showNode } from '../../shared';
import type { EntryDialogProps } from './types';

const TEXTAREA_SHORT = 'min-h-20 resize-y leading-[1.5]';

const COUNTER = 'text-[0.875rem] text-muted tabular-nums';

const STATUS_DOT: Record<EntryStatus, string> = { pendente: 'bg-accent', gerado: 'bg-warn', agendado: 'bg-sched', postado: 'bg-ok' };

/** "quinta-feira, 22 de outubro de 2026", ou um aviso se a data não for válida. */
function dateHint(date: string): string {
  const p = parseISO(date);
  if (!p || !isValidDate(date)) return 'Escolha uma data válida.';
  const weekday = new Date(p.year, p.month, p.day).toLocaleDateString('pt-BR', { weekday: 'long' });
  return `${weekday}, ${formatDay(date, true)}`;
}

export default function EntryDialog({
  editing,
  entriesOn,
  hasPost,
  onViewPost,
  onSave,
  onDelete,
  onClose
}: EntryDialogProps) {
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
