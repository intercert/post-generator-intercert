'use client';

import { useState } from 'react';
import type { CopyState } from '@/lib/generate/screen-types';
import { cn } from '@/lib/utils';
import {
  CP_BTN_GHOST_FULL,
  CP_BTN_GHOST_OK_FULL,
  CP_BTN_PRIMARY_FULL,
  CP_CARD,
  CP_FAILURE,
  CP_FAILURE_LIST,
  CP_FAILURE_TITLE,
  CP_FIELD,
  CP_HINT_FLUSH,
  CP_INPUT,
  CP_LABEL,
  CP_ROW,
  CP_TEXTAREA,
  CP_TITLE
} from '@/styles/criar-post';
import type { ImageFailureBlockProps } from './types';

/** A imagem não saiu, mas o texto sim: mostra o texto para copiar e deixa tentar de novo. Nada foi salvo. */
export default function ImageFailureBlock({
  texto,
  onRetry
}: ImageFailureBlockProps) {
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
    <section className={cn(CP_CARD, CP_FAILURE)} aria-labelledby="image-failed-title">
      <h2 className={CP_TITLE} id="image-failed-title">
        A imagem não foi gerada, mas o texto está pronto
      </h2>
      <p className={CP_HINT_FLUSH}>
        Escrito por {texto.usedProvider}. Este post <strong>não foi salvo</strong> e o dia do calendário não mudou. Copie o
        texto se quiser, ou tente de novo (o texto também será refeito).
      </p>
      <p className={CP_FAILURE_TITLE}>
        <strong>{texto.titulo}</strong>
        {texto.subtitulo && <> · {texto.subtitulo}</>}
      </p>
      {texto.itens.length > 0 && (
        <ul className={CP_FAILURE_LIST}>
          {texto.itens.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {texto.cta && <p className={CP_HINT_FLUSH}>Chamada: {texto.cta}</p>}
      <div className={CP_FIELD}>
        <label className={CP_LABEL} htmlFor="legenda-falha">
          Legenda
        </label>
        <textarea id="legenda-falha" className={cn(CP_INPUT, CP_TEXTAREA)} rows={6} value={texto.legenda} readOnly />
      </div>
      <div className={CP_ROW}>
        <button type="button" className={CP_BTN_PRIMARY_FULL} onClick={onRetry}>
          Tentar de novo
        </button>
        <button type="button" className={copy === 'copied' ? CP_BTN_GHOST_OK_FULL : CP_BTN_GHOST_FULL} onClick={() => void copyCaption()}>
          {copy === 'copied' ? 'Copiado' : copy === 'failed' ? 'Não foi possível copiar' : 'Copiar legenda'}
        </button>
      </div>
    </section>
  );
}
