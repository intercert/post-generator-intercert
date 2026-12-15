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
    <section className="callout" aria-labelledby="image-failed-title">
      <h2 className="q" id="image-failed-title">
        A imagem não foi gerada, mas o texto está pronto
      </h2>
      <p className="hint">
        Escrito por {texto.usedProvider}. Este post <strong>não foi salvo</strong> e o dia do calendário não mudou. Copie o
        texto se quiser, ou tente de novo (o texto também será refeito).
      </p>
      <p>
        <strong>{texto.titulo}</strong>
        {texto.subtitulo && <> · {texto.subtitulo}</>}
      </p>
      {texto.itens.length > 0 && (
        <ul>
          {texto.itens.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {texto.cta && <p className="hint">Chamada: {texto.cta}</p>}
      <label className="q" htmlFor="legenda-falha">
        Legenda
      </label>
      <textarea id="legenda-falha" className="input textarea" value={texto.legenda} readOnly />
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Tentar de novo
        </button>
        <button type="button" className={`btn btn-quiet${copy === 'copied' ? ' btn-ok' : ''}`} onClick={() => void copyCaption()}>
          {copy === 'copied' ? 'Copiado' : copy === 'failed' ? 'Não foi possível copiar' : 'Copiar legenda'}
        </button>
      </div>
    </section>
  );
}
