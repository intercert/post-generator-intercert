'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FUNNEL_DAYS, FUNNEL_GOALS, FUNNEL_GOAL_LABEL, FUNNEL_LIMITS, FUNNEL_PACES, FUNNEL_PACE_LABEL, type FunnelBrief } from '@/lib/agents/funnel-types';
import { DEFAULT_BRIEF_FORM, validateBrief, type BriefErrors, type BriefField, type BriefForm } from '@/lib/agents/funnel-view';

const FIELD_ORDER: BriefField[] = ['objetivo', 'oferta', 'publico', 'duracaoDias', 'observacoes'];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-erro`} className="fn-field-error" role="alert">
      {message}
    </p>
  );
}

/** O briefing do funil: só objetivo e oferta são obrigatórios, o resto já vem com um valor sensato. */
export default function BriefFormView({
  creating,
  error,
  hasFunnels,
  onSubmit,
  onCancel
}: {
  creating: boolean;
  error: string | null;
  hasFunnels: boolean;
  onSubmit: (brief: FunnelBrief) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<BriefForm>(DEFAULT_BRIEF_FORM);
  const [errors, setErrors] = useState<BriefErrors>({});
  const errorBox = useRef<HTMLDivElement>(null);

  // Falhou depois de uma espera longa: leva o olhar (e o leitor de tela) até a mensagem, no alto do cartão
  useEffect(() => {
    if (error && !creating) errorBox.current?.focus();
  }, [error, creating]);

  const set = <K extends keyof BriefForm>(key: K, value: BriefForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    const result = validateBrief(form);
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((f) => result.errors[f]);
      if (first) document.getElementById(`fn-${first}`)?.focus();
      return;
    }
    setErrors({});
    await onSubmit(result.brief);
  }

  const invalid = (f: BriefField) => (errors[f] ? { 'aria-invalid': true, 'aria-describedby': `fn-${f}-erro` } : {});

  return (
    <section className="fn-card fn-form" aria-label="Novo funil" aria-busy={creating}>
      <header className="fn-card-head">
        <span className="pn-eyebrow">Novo funil</span>
        <h2>O que o funil precisa conseguir?</h2>
        <p className="fn-hint">Só o objetivo e a oferta são obrigatórios; o resto já vem preenchido. Nada é enviado nem publicado sem a sua aprovação.</p>
      </header>

      {creating && (
        <div className="fn-making" role="status" aria-live="polite">
          <p>
            <i className="fn-dot" aria-hidden="true" />O Arquiteto de funil está montando o funil…
          </p>
          <p className="fn-hint">O plano pode levar alguns instantes para ficar pronto. Deixe esta tela aberta.</p>
          <div className="fn-making-bands" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      )}

      {error && !creating && (
        <div className="fn-banner" data-tone="erro" role="alert" tabIndex={-1} ref={errorBox}>
          <p>{error}</p>
        </div>
      )}

      <form className="fn-fields" onSubmit={(e) => void submit(e)} noValidate hidden={creating}>
        <div className="fn-field">
          <label htmlFor="fn-objetivo">Objetivo do funil</label>
          <textarea
            id="fn-objetivo"
            rows={3}
            maxLength={FUNNEL_LIMITS.objetivo}
            value={form.objetivo}
            disabled={creating}
            onChange={(e) => set('objetivo', e.target.value)}
            placeholder="Ex.: captar contatos de empresas que precisam de certificado digital"
            {...invalid('objetivo')}
          />
          <FieldError id="fn-objetivo" message={errors.objetivo} />
        </div>

        <fieldset className="fn-field" disabled={creating}>
          <legend>Tipo de funil</legend>
          <div className="fn-seg" role="radiogroup" aria-label="Tipo de funil">
            {FUNNEL_GOALS.map((g) => (
              <label key={g} className="fn-seg-opt">
                <input type="radio" name="fn-tipo" value={g} checked={form.tipo === g} onChange={() => set('tipo', g)} />
                <span>{FUNNEL_GOAL_LABEL[g]}</span>
              </label>
            ))}
          </div>
          <p className="fn-hint">Muda a oferta de cada etapa e a métrica que importa.</p>
        </fieldset>

        <div className="fn-field">
          <label htmlFor="fn-oferta">Oferta</label>
          <input
            id="fn-oferta"
            type="text"
            maxLength={FUNNEL_LIMITS.oferta}
            value={form.oferta}
            disabled={creating}
            onChange={(e) => set('oferta', e.target.value)}
            placeholder="Ex.: consulta gratuita sobre o certificado ideal"
            {...invalid('oferta')}
          />
          <p className="fn-hint">O que a empresa oferece no fim do funil: produto, serviço, consulta ou material.</p>
          <FieldError id="fn-oferta" message={errors.oferta} />
        </div>

        <div className="fn-field">
          <label htmlFor="fn-publico">Público (opcional)</label>
          <input
            id="fn-publico"
            type="text"
            maxLength={FUNNEL_LIMITS.publico}
            value={form.publico}
            disabled={creating}
            onChange={(e) => set('publico', e.target.value)}
            placeholder="Ex.: donos de pequenas empresas e contadores"
            {...invalid('publico')}
          />
          <FieldError id="fn-publico" message={errors.publico} />
        </div>

        <div className="fn-row">
          <div className="fn-field">
            <label htmlFor="fn-duracaoDias">Duração, em dias</label>
            <input
              id="fn-duracaoDias"
              type="text"
              inputMode="numeric"
              value={form.duracaoDias}
              disabled={creating}
              onChange={(e) => set('duracaoDias', e.target.value)}
              {...invalid('duracaoDias')}
            />
            <p className="fn-hint">
              De {FUNNEL_DAYS.min} a {FUNNEL_DAYS.max}. O padrão é {FUNNEL_DAYS.padrao}.
            </p>
            <FieldError id="fn-duracaoDias" message={errors.duracaoDias} />
          </div>

          <fieldset className="fn-field" disabled={creating}>
            <legend>Ritmo</legend>
            <div className="fn-seg" role="radiogroup" aria-label="Ritmo de publicação">
              {FUNNEL_PACES.map((p) => (
                <label key={p} className="fn-seg-opt">
                  <input type="radio" name="fn-ritmo" value={p} checked={form.ritmo === p} onChange={() => set('ritmo', p)} />
                  <span>{FUNNEL_PACE_LABEL[p]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="fn-field">
          <label htmlFor="fn-observacoes">Observações (opcional)</label>
          <textarea
            id="fn-observacoes"
            rows={3}
            maxLength={FUNNEL_LIMITS.observacoes}
            value={form.observacoes}
            disabled={creating}
            onChange={(e) => set('observacoes', e.target.value)}
            placeholder="Ex.: não falar de preço; citar o atendimento por WhatsApp"
            {...invalid('observacoes')}
          />
          <FieldError id="fn-observacoes" message={errors.observacoes} />
        </div>

        <div className="fn-actions">
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Montando o funil…' : 'Montar o funil'}
          </button>
          {hasFunnels && (
            <button type="button" className="btn btn-quiet" disabled={creating} onClick={onCancel}>
              Voltar aos funis
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
