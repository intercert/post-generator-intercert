'use client';

import { useState } from 'react';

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
      <section className="ac-card ac-done" role="status" aria-live="polite">
        <h2>{sent === 'aprovado' ? 'Obrigado! Post aprovado.' : 'Obrigado! Recebemos o seu pedido de ajustes.'}</h2>
        <p>{sent === 'aprovado' ? 'Quem cuida do post foi avisado. Você não precisa fazer mais nada.' : 'Quem cuida do post vai ler o seu recado e ajustar. Você não precisa fazer mais nada.'}</p>
      </section>
    );
  }

  const fields = (required: boolean) => (
    <>
      <label className="ac-field">
        <span className="label">Seu nome (opcional)</span>
        <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={NAME_MAX} autoComplete="name" />
      </label>
      <label className="ac-field">
        <span className="label">{required ? 'O que precisa mudar?' : 'Quer deixar um recado? (opcional)'}</span>
        <textarea
          className="textarea ac-comment"
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          maxLength={COMMENT_MAX}
          rows={5}
          required={required}
          placeholder={required ? 'Conte com suas palavras o que quer mudar no texto ou na arte.' : ''}
        />
        <span className="ac-count" aria-hidden="true">
          {comentario.length}/{COMMENT_MAX}
        </span>
      </label>
    </>
  );

  return (
    <section className="ac-card ac-answer" aria-label="Sua resposta">
      {mode === 'escolher' && (
        <>
          <h2>O que você achou?</h2>
          <div className="ac-actions">
            <button type="button" className="btn btn-primary btn-wide" onClick={() => setMode('aprovar')}>
              Aprovar
            </button>
            <button type="button" className="btn btn-quiet btn-wide" onClick={() => setMode('ajustes')}>
              Pedir ajustes
            </button>
          </div>
        </>
      )}

      {mode === 'aprovar' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send('aprovado');
          }}
        >
          <h2>Confirmar aprovação</h2>
          {fields(false)}
          {error && (
            <p role="alert" className="ac-error">
              {error}
            </p>
          )}
          <div className="ac-actions">
            <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
              {busy ? 'Enviando…' : 'Confirmar: está aprovado'}
            </button>
            <button type="button" className="btn btn-quiet btn-wide" disabled={busy} onClick={() => setMode('escolher')}>
              Voltar
            </button>
          </div>
        </form>
      )}

      {mode === 'ajustes' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send('ajustes');
          }}
        >
          <h2>Pedir ajustes</h2>
          {fields(true)}
          {error && (
            <p role="alert" className="ac-error">
              {error}
            </p>
          )}
          <div className="ac-actions">
            <button type="submit" className="btn btn-primary btn-wide" disabled={busy || comentario.trim().length < 3}>
              {busy ? 'Enviando…' : 'Enviar pedido de ajustes'}
            </button>
            <button type="button" className="btn btn-quiet btn-wide" disabled={busy} onClick={() => setMode('escolher')}>
              Voltar
            </button>
          </div>
        </form>
      )}
      <p className="ac-note">A sua resposta só avisa quem cuida do post. Nada é publicado por ela.</p>
    </section>
  );
}
