'use client';

import { useState } from 'react';
import type { CopyState, FailedPostText } from './types';

/** A imagem não saiu, mas o texto sim: mostra o texto para copiar e deixa tentar de novo. Nada foi salvo. */
export default function ImageFailureBlock({
  texto,
  onRetry
}: {
  texto: FailedPostText;
  onRetry: () => void;
}) {
  const [copy, setCopy] = useState<CopyState>('idle');

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(texto.legenda);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  }

  return (
    <section className="cp-card cp-failure" aria-labelledby="image-failed-title">
      <h2 className="cp-title" id="image-failed-title">
        A imagem não foi gerada, mas o texto está pronto
      </h2>
      <p className="cp-hint">
        Escrito por {texto.usedProvider}. Este post <strong>não foi salvo</strong> e o dia do calendário não mudou. Copie o
        texto se quiser, ou tente de novo (o texto também será refeito).
      </p>
      <p className="cp-failure-title">
        <strong>{texto.titulo}</strong>
        {texto.subtitulo && <> · {texto.subtitulo}</>}
      </p>
      {texto.itens.length > 0 && (
        <ul className="cp-failure-list">
          {texto.itens.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {texto.cta && <p className="cp-hint">Chamada: {texto.cta}</p>}
      <div className="cp-field">
        <label className="cp-label" htmlFor="legenda-falha">
          Legenda
        </label>
        <textarea id="legenda-falha" className="cp-input cp-textarea" rows={6} value={texto.legenda} readOnly />
      </div>
      <div className="cp-row">
        <button type="button" className="cp-btn cp-btn-primary" onClick={onRetry}>
          Tentar de novo
        </button>
        <button type="button" className={`cp-btn cp-btn-ghost${copy === 'copied' ? ' is-ok' : ''}`} onClick={() => void copyCaption()}>
          {copy === 'copied' ? 'Copiado' : copy === 'failed' ? 'Não foi possível copiar' : 'Copiar legenda'}
        </button>
      </div>
    </section>
  );
}
