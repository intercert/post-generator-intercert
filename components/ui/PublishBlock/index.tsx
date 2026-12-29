'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import { useCallback, useEffect, useState } from 'react';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import { updatePostCaption } from '@/lib/post-store';
import { CAPTION_LIMIT, PUBLISHABLE_FORMATS, UNPUBLISHABLE_FORMAT, isStoryFormat } from '@/lib/publishing/constants';
import type { PublicationView } from '@/lib/publishing/types';
import { ICON_CALENDAR_SMALL } from '@/components/ui/NavIcons';
import { calendarStore } from '@/hooks/use-calendar';
import { useAccountView } from '@/hooks/use-account-view';
import BestTimeHint from '@/components/ui/BestTimeHint';
import { cn } from '@/lib/utils';
import {
  CP_BTN_DANGER_FULL,
  CP_BTN_PRIMARY_FULL,
  CP_BTN_SCHED_FULL,
  CP_CARD,
  CP_DATETIME,
  CP_DATETIME_INPUT,
  CP_ERROR,
  CP_FULL_ON_PHONE,
  CP_HINT,
  CP_NOTE_OK,
  CP_NOTE_SCHED,
  CP_PUBLISH,
  CP_PUBLISH_ACTIONS,
  CP_PUBLISH_HEAD,
  CP_SCHEDULE,
  CP_STATUS,
  CP_SUB,
  CP_TITLE
} from '@/styles/criar-post';
import type { PublishBlockProps } from './types';

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** O agendador do servidor roda a cada 5 minutos, então o horário precisa estar pelo menos 5 minutos à frente. */
const MIN_LEAD_MINUTES = 5;

/**
 * Aprovar o post do dia: publicar agora no Instagram da empresa, ou agendar (o painel publica na hora marcada).
 * Quem usa deve passar `key` com o dia e a posição, para o estado recomeçar ao trocar de post.
 */
export default function PublishBlock({ date, slot, formatId, caption }: PublishBlockProps) {
  const [publication, setPublication] = useState<PublicationView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [when, setWhen] = useState('');
  const account = useAccountView();
  const story = isStoryFormat(formatId);
  const what = story ? 'story' : 'post';
  const title = account?.conectada ? `Publicar em @${account.username}` : 'Publicar no Instagram';

  const fetchLatest = useCallback(
    () => apiJson<{ publication: PublicationView | null }>(`/api/publications?date=${date}&slot=${slot}`, { cache: 'no-store' }),
    [date, slot]
  );

  useEffect(() => {
    let alive = true;
    fetchLatest()
      .then((data) => alive && setPublication(data.publication))
      // sem a última publicação a tela ainda deixa publicar; o servidor recusa duplicadas
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [fetchLatest]);

  if (!PUBLISHABLE_FORMATS.includes(formatId)) {
    return (
      <section className={cn(CP_CARD, CP_PUBLISH)} aria-labelledby="publicar-titulo">
        <h2 id="publicar-titulo" className={CP_TITLE}>
          {title}
        </h2>
        <p className={CP_HINT}>{UNPUBLISHABLE_FORMAT}</p>
      </section>
    );
  }

  const done = publication?.estado === 'publicada';
  const scheduled = publication?.estado === 'agendada';
  const overLimit = !story && caption.length > CAPTION_LIMIT;
  const locked = busy || done || scheduled || overLimit || publication?.estado === 'publicando';

  /** Salva a legenda editada, pede ao servidor e guarda a publicação devolvida; erros viram a mensagem da tela. */
  async function send(run: () => Promise<Response>, fallback: string, after?: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      // A legenda editada na tela precisa estar salva antes: o servidor publica a que está no banco (story não tem)
      if (!story) await updatePostCaption(date, slot, caption);
      const res = await run();
      if (!res.ok) throw new Error(await errorFrom(res, fallback));
      const data = await readKeepAliveJson<{ publication: PublicationView }>(res, fallback);
      setPublication(data.publication);
      await after?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
      await fetchLatest().then((data) => setPublication(data.publication), () => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function publishNow() {
    if (!(await confirmDialog({ title: 'Publicar agora?', text: story
      ? 'O story vai ao ar no Instagram da empresa, sem legenda, e fica 24 horas. Depois de publicado, só dá para excluir no próprio Instagram.'
      : 'O post vai ao ar no Instagram da empresa. Depois de publicado, só dá para excluir no próprio Instagram.', confirmLabel: 'Publicar' }))) return;
    // O servidor marcou o item como postado; a tela do calendário precisa saber
    void send(() => fetch('/api/publications', jsonRequest('POST', { date, slot, story })), 'Não foi possível publicar agora.', () => calendarStore.refresh());
  }

  async function schedule() {
    const target = new Date(when);
    if (!when || Number.isNaN(target.getTime())) {
      setError('Escolha a data e a hora de publicação.');
      return;
    }
    if (target.getTime() < Date.now() + MIN_LEAD_MINUTES * 60_000) {
      setError(`O horário precisa ser pelo menos ${MIN_LEAD_MINUTES} minutos no futuro.`);
      return;
    }
    if (!(await confirmDialog({ title: 'Agendar a publicação?', text: `Este ${what} será agendado para ${fmt(target.toISOString())}. O painel o publica sozinho nessa hora.`, confirmLabel: 'Agendar' }))) return;
    // O servidor marcou o item como agendado; a tela do calendário precisa saber
    void send(() => fetch('/api/publications', jsonRequest('POST', { date, slot, story, agendarPara: target.toISOString() })), 'Não foi possível agendar.', () =>
      calendarStore.refresh()
    );
  }

  async function cancel() {
    if (!publication || !(await confirmDialog({ title: 'Cancelar o agendamento?', text: `O ${what} não será publicado.`, confirmLabel: 'Cancelar agendamento', cancelLabel: 'Voltar', danger: true }))) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiJson<{ publication: PublicationView }>(`/api/publications/${publication.id}`, jsonRequest('DELETE'));
      setPublication(data.publication);
      await calendarStore.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível cancelar o agendamento.');
      await fetchLatest().then((data) => setPublication(data.publication), () => undefined);
    } finally {
      setBusy(false);
    }
  }

  const status = done
    ? { label: 'Publicado', tone: 'ok' }
    : scheduled
      ? { label: 'Agendado', tone: 'sched' }
      : publication?.estado === 'publicando'
        ? { label: 'Publicando…', tone: 'sched' }
        : overLimit || publication?.estado === 'falhou'
          ? { label: overLimit ? 'Legenda longa demais' : 'Falhou', tone: 'bad' }
          : { label: 'Pronto para envio', tone: 'ok' };

  return (
    <section className={cn(CP_CARD, CP_PUBLISH)} aria-labelledby="publicar-titulo">
      <div className={CP_PUBLISH_HEAD}>
        <div>
          <h2 id="publicar-titulo" className={CP_TITLE}>
            {title}
          </h2>
          <p className={CP_SUB}>
            <BestTimeHint />
          </p>
        </div>
        <span className={CP_STATUS} data-tone={status.tone}>
          {status.label}
        </span>
      </div>

      {done && publication?.publishedAt && (
        <p className={CP_NOTE_OK} role="status">
          Publicado no Instagram em {fmt(publication.publishedAt)}. O item do calendário está como postado.
        </p>
      )}
      {scheduled && publication?.agendadaPara && (
        <p className={CP_NOTE_SCHED} role="status">
          Agendado para {fmt(publication.agendadaPara)}. O painel publica sozinho nessa hora, desde que o agendador do servidor esteja
          ligado; pode atrasar até {MIN_LEAD_MINUTES} minutos. Vai ao ar {story ? 'a arte' : 'a legenda e a arte'} do momento do agendamento:
          para mudar, cancele o agendamento antes.
        </p>
      )}
      {error && (
        <p role="alert" className={CP_ERROR}>
          {error}
        </p>
      )}
      {!error && publication?.estado === 'falhou' && publication.motivo && (
        <p role="alert" className={CP_ERROR}>
          A última tentativa falhou: {publication.motivo}
        </p>
      )}
      {overLimit && (
        <p role="alert" className={CP_ERROR}>
          A legenda passa de {CAPTION_LIMIT} caracteres, o limite do Instagram. Reduza a legenda para publicar.
        </p>
      )}

      {story && !done && (
        <p className={CP_HINT}>
          Story vai sem legenda e sem figurinhas (link, enquete ou localização) e fica 24 horas no ar. A Meta só publica story por aqui
          em conta Comercial (Business).
        </p>
      )}

      <div className={CP_PUBLISH_ACTIONS}>
        <button type="button" className={cn(CP_BTN_PRIMARY_FULL, CP_FULL_ON_PHONE)} onClick={publishNow} disabled={locked}>
          {busy ? 'Aguarde… pode levar até um minuto' : done ? 'Já publicado' : 'Aprovar e publicar agora'}
        </button>
        {scheduled && (
          <button type="button" className={cn(CP_BTN_DANGER_FULL, CP_FULL_ON_PHONE)} onClick={cancel} disabled={busy}>
            Cancelar agendamento
          </button>
        )}
        {!done && !scheduled && (
          <div className={CP_SCHEDULE}>
            <label className={CP_DATETIME} htmlFor="agendar-quando">
              <span className="sr-only">Agendar para (data e hora)</span>
              <span aria-hidden="true">{ICON_CALENDAR_SMALL}</span>
              <input className={CP_DATETIME_INPUT} id="agendar-quando" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
            <button type="button" className={cn(CP_BTN_SCHED_FULL, CP_FULL_ON_PHONE)} onClick={schedule} disabled={locked || !when}>
              Aprovar e agendar
            </button>
          </div>
        )}
      </div>

      {!done && !scheduled && (
        <p className={CP_HINT}>O horário vale no fuso do seu navegador. Mínimo de {MIN_LEAD_MINUTES} minutos à frente.</p>
      )}
    </section>
  );
}
