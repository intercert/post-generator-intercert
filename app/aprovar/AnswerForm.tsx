'use client';

import { useState } from 'react';
import { FORM_INPUT, FORM_LABEL, btn } from '@/app/_agencia/ui';
import { CARD, CARD_H2, NOTICE_TEXT, NOTICE_TITLE } from './ui';

type Mode = 'escolher' | 'aprovar' | 'ajustes' | 'enviada';

const COMMENT_MAX = 1000;
const NAME_MAX = 120;

/**
 * Os dois botões do cliente. Sem login e sem cookie: o código do link, que já está na página, vai no caminho da rota
 * pública. A resposta é só informação; quem aprova e publica o post continua sendo a agência (AD-8).
 */
export default function AnswerForm({ codigo }: { codigo: string }) {
  const [mode, setMode] = useState<Mode>('escolher');
  const [nome, setNome] = useState('');
  const [comentario, setComentario] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<'aprovado' | 'ajustes' | null>(null);

  async function send(decisao: 'aprovado' | 'ajustes') {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/aprovacao/${codigo}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ decisao, nome: nome.trim() || undefined, comentario: comentario.trim() || undefined })
      });
      let body: { error?: unknown; respondido?: unknown } = {};
      try {
        body = await res.json();
      } catch {
        // resposta sem JSON
      }
      if (res.ok) {
        setSent(decisao);
        setMode('enviada');
        return;
      }
      setError(typeof body.error === 'string' ? body.error : 'Não foi possível enviar a sua resposta. Tente de novo.');
    } catch {
      setError('Não foi possível falar com o servidor. Confira a conexão e tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'enviada') {
    return (
      <section className={`${CARD} items-start`} role="status" aria-live="polite">
        <h2 className={NOTICE_TITLE}>{sent === 'aprovado' ? 'Obrigado! Post aprovado.' : 'Obrigado! Recebemos o seu pedido de ajustes.'}</h2>
        <p className={NOTICE_TEXT}>{sent === 'aprovado' ? 'Quem cuida do post foi avisado. Você não precisa fazer mais nada.' : 'Quem cuida do post vai ler o seu recado e ajustar. Você não precisa fazer mais nada.'}</p>
      </section>
    );
  }

  const fields = (required: boolean) => (
    <>
      <label className="relative flex flex-col gap-1.5">
        <span className={FORM_LABEL}>Seu nome (opcional)</span>
        <input className={FORM_INPUT} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={NAME_MAX} autoComplete="name" />
      </label>
      <label className="relative flex flex-col gap-1.5">
        <span className={FORM_LABEL}>{required ? 'O que precisa mudar?' : 'Quer deixar um recado? (opcional)'}</span>
        <textarea
          className={`${FORM_INPUT} min-h-28 resize-y leading-[1.5]`}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          maxLength={COMMENT_MAX}
          rows={5}
          required={required}
          placeholder={required ? 'Conte com suas palavras o que quer mudar no texto ou na arte.' : ''}
        />
        <span className="self-end text-muted text-[0.75rem]" aria-hidden="true">
          {comentario.length}/{COMMENT_MAX}
        </span>
      </label>
    </>
  );

  return (
    <section className={`${CARD}`} aria-label="Sua resposta">
      {mode === 'escolher' && (
        <>
          <h2 className={CARD_H2}>O que você achou?</h2>
          <div className="flex flex-col gap-2.5 min-[640px]:flex-row">
            <button type="button" className={`${btn('primary', 'wide')} min-h-12 min-[640px]:flex-1`} onClick={() => setMode('aprovar')}>
              Aprovar
            </button>
            <button type="button" className={`${btn('quiet', 'wide')} min-h-12 min-[640px]:flex-1`} onClick={() => setMode('ajustes')}>
              Pedir ajustes
            </button>
          </div>
        </>
      )}

      {mode === 'aprovar' && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send('aprovado');
          }}
        >
          <h2 className={CARD_H2}>Confirmar aprovação</h2>
          {fields(false)}
          {error && (
            <p role="alert" className="text-danger text-[0.9375rem]">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2.5 min-[640px]:flex-row">
            <button type="submit" className={`${btn('primary', 'wide')} min-h-12 min-[640px]:flex-1`} disabled={busy}>
              {busy ? 'Enviando…' : 'Confirmar: está aprovado'}
            </button>
            <button type="button" className={`${btn('quiet', 'wide')} min-h-12 min-[640px]:flex-1`} disabled={busy} onClick={() => setMode('escolher')}>
              Voltar
            </button>
          </div>
        </form>
      )}

      {mode === 'ajustes' && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send('ajustes');
          }}
        >
          <h2 className={CARD_H2}>Pedir ajustes</h2>
          {fields(true)}
          {error && (
            <p role="alert" className="text-danger text-[0.9375rem]">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2.5 min-[640px]:flex-row">
            <button type="submit" className={`${btn('primary', 'wide')} min-h-12 min-[640px]:flex-1`} disabled={busy || comentario.trim().length < 3}>
              {busy ? 'Enviando…' : 'Enviar pedido de ajustes'}
            </button>
            <button type="button" className={`${btn('quiet', 'wide')} min-h-12 min-[640px]:flex-1`} disabled={busy} onClick={() => setMode('escolher')}>
              Voltar
            </button>
          </div>
        </form>
      )}
      <p className="text-muted text-[0.8125rem] text-center">A sua resposta só avisa quem cuida do post. Nada é publicado por ela.</p>
    </section>
  );
}
