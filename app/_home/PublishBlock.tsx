'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { Slot } from '@/lib/calendar';
import { updatePostCaption } from '@/lib/post-store';
import { CAPTION_LIMIT, PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';
import type { PublicationView } from '@/lib/publishing/types';
import { calendarStore } from '@/lib/use-calendar';

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * "Aprovar e publicar agora": a pessoa aprova o post do dia e o painel o publica no Instagram da empresa.
 * Quem usa deve passar `key` com o dia e a posição, para o estado recomeçar ao trocar de post.
 */
export default function PublishBlock({ date, slot, formatId, caption }: { date: string; slot: Slot; formatId: string; caption: string }) {
  const [publication, setPublication] = useState<PublicationView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
  const overLimit = caption.length > CAPTION_LIMIT;

  async function publish() {
    if (!window.confirm('Publicar este post agora no Instagram da empresa? Depois de publicado, só dá para apagar no próprio Instagram.')) return;
    setBusy(true);
    setError('');
    try {
      // A legenda editada na tela precisa estar salva antes: o servidor publica a que está no banco
      await updatePostCaption(date, slot, caption);
      const res = await fetch('/api/publications', jsonRequest('POST', { date, slot }));
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível publicar agora.'));
      const data = await readKeepAliveJson<{ publication: PublicationView }>(res, 'Não foi possível publicar agora.');
      setPublication(data.publication);
      // O servidor marcou o item como postado; a tela do calendário precisa saber
      await calendarStore.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível publicar agora.');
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
        <button type="button" className="btn btn-primary" onClick={publish} disabled={busy || done || overLimit || publication?.estado === 'publicando'}>
          {busy ? 'Publicando… pode levar até um minuto' : done ? 'Já publicado' : 'Aprovar e publicar agora'}
        </button>
      </div>
    </section>
  );
}
