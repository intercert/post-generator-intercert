'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { Slot } from '@/lib/calendar';
import { updatePostCaption } from '@/lib/post-store';
import { CAPTION_LIMIT, PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';
import type { PublicationView } from '@/lib/publishing/types';
import { calendarStore } from '@/lib/use-calendar';

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** O agendador do servidor roda a cada 5 minutos, então o horário precisa estar pelo menos 5 minutos à frente. */
const MIN_LEAD_MINUTES = 5;

/**
 * Aprovar o post do dia: publicar agora no Instagram da empresa, ou agendar (o painel publica na hora marcada).
 * Quem usa deve passar `key` com o dia e a posição, para o estado recomeçar ao trocar de post.
 */
export default function PublishBlock({ date, slot, formatId, caption }: { date: string; slot: Slot; formatId: string; caption: string }) {
  const [publication, setPublication] = useState<PublicationView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [when, setWhen] = useState('');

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
      <p className="hint">Por enquanto o painel só publica posts de feed (quadrado ou retrato) no Instagram. Stories ainda não.</p>
    );
  }

  const done = publication?.estado === 'publicada';
  const scheduled = publication?.estado === 'agendada';
  const overLimit = caption.length > CAPTION_LIMIT;
  const locked = busy || done || scheduled || overLimit || publication?.estado === 'publicando';

  /** Salva a legenda editada, pede ao servidor e guarda a publicação devolvida; erros viram a mensagem da tela. */
  async function send(run: () => Promise<Response>, fallback: string, after?: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      // A legenda editada na tela precisa estar salva antes: o servidor publica a que está no banco
      await updatePostCaption(date, slot, caption);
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

  function publishNow() {
    if (!window.confirm('Publicar este post agora no Instagram da empresa? Depois de publicado, só dá para apagar no próprio Instagram.')) return;
    // O servidor marcou o item como postado; a tela do calendário precisa saber
    void send(() => fetch('/api/publications', jsonRequest('POST', { date, slot })), 'Não foi possível publicar agora.', () => calendarStore.refresh());
  }

  function schedule() {
    const target = new Date(when);
    if (!when || Number.isNaN(target.getTime())) {
      setError('Escolha a data e a hora de publicação.');
      return;
    }
    if (target.getTime() < Date.now() + MIN_LEAD_MINUTES * 60_000) {
      setError(`O horário precisa ser pelo menos ${MIN_LEAD_MINUTES} minutos no futuro.`);
      return;
    }
    if (!window.confirm(`Agendar este post para ${fmt(target.toISOString())}? O painel o publica sozinho nessa hora.`)) return;
    void send(() => fetch('/api/publications', jsonRequest('POST', { date, slot, agendarPara: target.toISOString() })), 'Não foi possível agendar.');
  }

  async function cancel() {
    if (!publication || !window.confirm('Cancelar o agendamento? O post não será publicado.')) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiJson<{ publication: PublicationView }>(`/api/publications/${publication.id}`, jsonRequest('DELETE'));
      setPublication(data.publication);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível cancelar o agendamento.');
      await fetchLatest().then((data) => setPublication(data.publication), () => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="block" aria-labelledby="publicar-titulo">
      <h3 id="publicar-titulo" className="q">
        Publicar no Instagram
      </h3>
      {done && publication?.publishedAt && (
        <p className="notice-ok" role="status">
          Publicado no Instagram em {fmt(publication.publishedAt)}. O item do calendário está como postado.
        </p>
      )}
      {scheduled && publication?.agendadaPara && (
        <p className="notice-ok" role="status">
          Agendado para {fmt(publication.agendadaPara)}. O painel publica sozinho nessa hora, desde que o agendador do servidor esteja
          ligado; pode atrasar até {MIN_LEAD_MINUTES} minutos.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!error && publication?.estado === 'falhou' && publication.motivo && (
        <p role="alert" className="error">
          A última tentativa falhou: {publication.motivo}
        </p>
      )}
      {overLimit && (
        <p role="alert" className="error">
          A legenda passa de {CAPTION_LIMIT} caracteres, o limite do Instagram. Reduza a legenda para publicar.
        </p>
      )}

      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={publishNow} disabled={locked}>
          {busy ? 'Aguarde… pode levar até um minuto' : done ? 'Já publicado' : 'Aprovar e publicar agora'}
        </button>
        {scheduled && (
          <button type="button" className="btn btn-quiet btn-danger" onClick={cancel} disabled={busy}>
            Cancelar agendamento
          </button>
        )}
      </div>

      {!done && !scheduled && (
        <div className="field">
          <label htmlFor="agendar-quando" className="label">
            Ou agendar para
          </label>
          <p className="hint field-hint">O horário vale no fuso do seu navegador. Mínimo de {MIN_LEAD_MINUTES} minutos à frente.</p>
          <input
            id="agendar-quando"
            className="input input-date"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
          <div className="actions">
            <button type="button" className="btn" onClick={schedule} disabled={locked || !when}>
              Aprovar e agendar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
