'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { PublicLinkView } from '@/lib/capture/types';
import { LEAD_LIMITS } from '@/lib/leads/lead-types';
import { BTN_PRIMARY, ERROR_BOX, INPUT, LABEL } from '@/styles/painel';
import { PUBLIC_CARD, PUBLIC_NOTE, PUBLIC_TITLE } from '@/styles/publico';
import type { LinkFormProps } from './types';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Não foi possível concluir. Tente de novo.');

/** Conta o clique ao abrir e mostra o formulário, ou leva ao WhatsApp quando o link é direto. */
export default function LinkForm({ codigo }: LinkFormProps) {
  const [view, setView] = useState<PublicLinkView | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  // O modo de desenvolvimento monta duas vezes: o clique é contado uma vez
  const opened = useRef(false);
  const base = `/api/public/captura/${encodeURIComponent(codigo)}`;

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    apiJson<PublicLinkView>(`${base}/clique`, jsonRequest('POST'))
      .then((data) => {
        setView(data);
        const target = data.siteUrl ?? data.whatsappUrl;
        if (target) window.location.replace(target);
      })
      .catch((e: unknown) => setLoadError(messageOf(e)));
  }, [base]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError('');
    try {
      await apiJson(base, jsonRequest('POST', { nome: form.get('nome'), contato: form.get('contato'), aceite: form.get('aceite') === 'on', site: form.get('site') }));
      setSent(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setSending(false);
    }
  }

  if (loadError) return <p className={PUBLIC_NOTE} role="alert">{loadError}</p>;
  if (!view) return <p className={PUBLIC_NOTE} role="status">Abrindo…</p>;

  return (
    <>
      <header>
        {view.empresa && <p className={PUBLIC_NOTE}>{view.empresa}</p>}
        <h1 className={PUBLIC_TITLE}>{view.titulo}</h1>
      </header>

      {view.siteUrl ? (
        <section className={PUBLIC_CARD}>
          <p className={PUBLIC_NOTE}>Abrindo o site. Se nada acontecer, toque no botão.</p>
          <a className={BTN_PRIMARY} href={view.siteUrl} rel="noreferrer">
            Ir para o site
          </a>
        </section>
      ) : view.whatsappUrl ? (
        <section className={PUBLIC_CARD}>
          <p className={PUBLIC_NOTE}>Abrindo o WhatsApp. Se nada acontecer, toque no botão.</p>
          <a className={BTN_PRIMARY} href={view.whatsappUrl} rel="noreferrer">
            Abrir o WhatsApp
          </a>
        </section>
      ) : sent ? (
        <section className={PUBLIC_CARD} role="status">
          <p>Recebemos o seu contato. Obrigado!</p>
        </section>
      ) : (
        <form className={PUBLIC_CARD} onSubmit={(e) => void submit(e)}>
          <p className={PUBLIC_NOTE}>Deixe seu contato para falarmos com você.</p>
          {error && (
            <p className={ERROR_BOX} role="alert">
              {error}
            </p>
          )}
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Nome</span>
            <input className={INPUT} name="nome" type="text" maxLength={LEAD_LIMITS.nome} autoComplete="name" required />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>WhatsApp ou e-mail</span>
            <input className={INPUT} name="contato" type="text" maxLength={LEAD_LIMITS.contato} required />
          </label>
          {/* Campo-isca: fora da tela e fora do teclado; só robôs o preenchem */}
          <div className="absolute left-[-10000px]" aria-hidden="true">
            <label>
              Site
              <input name="site" type="text" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="flex items-start gap-2.5 text-[0.9375rem] leading-[1.45]">
            <input className="mt-1 size-4 flex-none" name="aceite" type="checkbox" required />
            <span className="whitespace-pre-line">{view.aceite}</span>
          </label>
          {view.politicaUrl && (
            <a className="text-accent-text text-[0.875rem]" href={view.politicaUrl} target="_blank" rel="noreferrer">
              Política de privacidade
            </a>
          )}
          <button type="submit" className={BTN_PRIMARY} disabled={sending}>
            {sending ? 'Enviando…' : 'Enviar'}
          </button>
        </form>
      )}
    </>
  );
}
