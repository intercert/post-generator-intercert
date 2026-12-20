'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import { useEffect, useRef, useState } from 'react';
import { ACTIONS, ACTION_BTN, BTN_SMALL, ERROR, INPUT, MODAL_BTN, MODAL_BTN_PRIMARY, btn } from '@/styles/conta';
import Modal from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { entryKey, formatDay, needsWork } from '@/lib/calendar';
import { getFormat } from '@/lib/formats';
import { LAYOUT_LABELS } from '@/lib/brand';
import PublishBlock from '@/components/ui/PublishBlock';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { deletePostWarning } from '@/lib/calendar-warnings';
import { postsStore } from '@/lib/post-store';
import { calendarStore, setEntryStatus } from '@/hooks/use-calendar';
import GenerateLink from '../GenerateLink';
import { lookupSchedule } from '../../publicacao-client';
import { TEXTAREA, LABEL_PLAIN, CAPTION_HEAD, CALLOUT, TOUCH, ordinal, showNode } from '../../shared';
import type { ViewPostDialogProps } from './types';

export default function ViewPostDialog({
  entry,
  post,
  ofDay,
  onClose
}: ViewPostDialogProps) {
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
