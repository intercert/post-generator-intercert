'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FUNNEL_DAYS, FUNNEL_GOALS, FUNNEL_GOAL_LABEL, FUNNEL_LIMITS, FUNNEL_PACES, FUNNEL_PACE_LABEL, type FunnelBrief } from '@/lib/agents/funnel-types';
import { DEFAULT_BRIEF_FORM, validateBrief, type BriefErrors, type BriefField, type BriefForm } from '@/lib/agents/funnel-view';
import { EYEBROW, btn } from '@/app/_agencia/ui';
import { readPrefill } from '@/lib/handoff/planning';
import { usePrefill } from '@/lib/handoff/use-prefill';
import { BANNER_TEXT, BANNER_TONE, CARD, DOT, FIELD, FIELD_ERROR, H2, HINT, INPUT, LABEL, SEG, SEG_INPUT, SEG_OPT, SEG_PILL } from './ui';

/** Cada faixa do aviso de "montando o funil": pulsa, e a de baixo é mais estreita (a animação está em funil.css). */
const BAND_BAR = 'h-2.5 rounded-[5px] bg-accent opacity-35 animate-[fn-pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none';

const FIELD_ORDER: BriefField[] = ['objetivo', 'oferta', 'publico', 'duracaoDias', 'observacoes'];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-erro`} className={FIELD_ERROR} role="alert">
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

  // Vindo da Estratégia, o que ela já sabe chega preenchido
  usePrefill(
    (params) =>
      readPrefill(params, { objetivo: FUNNEL_LIMITS.objetivo, oferta: FUNNEL_LIMITS.oferta, publico: FUNNEL_LIMITS.publico, observacoes: FUNNEL_LIMITS.observacoes }),
    (values) => setForm((f) => ({ ...f, ...values }))
  );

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
    <section className={`${CARD} gap-3.5 max-w-[52rem]`} aria-label="Novo funil" aria-busy={creating}>
      <header className="flex flex-col gap-1">
        <span className={EYEBROW}>Novo funil</span>
        <h2 className={H2}>O que o funil precisa conseguir?</h2>
        <p className={HINT}>Só o objetivo e a oferta são obrigatórios; o resto já vem preenchido. Nada é enviado nem publicado sem a sua aprovação.</p>
      </header>

      {creating && (
        <div className="flex flex-col gap-2.5 px-4 py-3.5 border border-dashed border-accent rounded-(--radius-control) bg-accent-wash" role="status" aria-live="polite">
          <p className="flex items-center gap-2.5 font-semibold">
            <i className={DOT} aria-hidden="true" />O Arquiteto de funil está montando o funil…
          </p>
          <p className={HINT}>O plano pode levar alguns instantes para ficar pronto. Deixe esta tela aberta.</p>
          <div className="flex flex-col items-center gap-1" aria-hidden="true">
            <i className={`${BAND_BAR} w-full`} />
            <i className={`${BAND_BAR} w-[84%] [animation-delay:0.15s]`} />
            <i className={`${BAND_BAR} w-[68%] [animation-delay:0.3s]`} />
            <i className={`${BAND_BAR} w-[52%] [animation-delay:0.45s]`} />
          </div>
        </div>
      )}

      {error && !creating && (
        <div className={BANNER_TONE.erro} role="alert" tabIndex={-1} ref={errorBox}>
          <p className={BANNER_TEXT}>{error}</p>
        </div>
      )}

      <form className="flex flex-col gap-[18px]" onSubmit={(e) => void submit(e)} noValidate hidden={creating}>
        <div className={FIELD}>
          <label className={LABEL} htmlFor="fn-objetivo">Objetivo do funil</label>
          <textarea
            className={INPUT}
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

        <fieldset className={FIELD} disabled={creating}>
          <legend className={LABEL}>Tipo de funil</legend>
          <div className={SEG} role="radiogroup" aria-label="Tipo de funil">
            {FUNNEL_GOALS.map((g) => (
              <label key={g} className={SEG_OPT}>
                <input className={SEG_INPUT} type="radio" name="fn-tipo" value={g} checked={form.tipo === g} onChange={() => set('tipo', g)} />
                <span className={SEG_PILL}>{FUNNEL_GOAL_LABEL[g]}</span>
              </label>
            ))}
          </div>
          <p className={HINT}>Muda a oferta de cada etapa e a métrica que importa.</p>
        </fieldset>

        <div className={FIELD}>
          <label className={LABEL} htmlFor="fn-oferta">Oferta</label>
          <input
            className={INPUT}
            id="fn-oferta"
            type="text"
            maxLength={FUNNEL_LIMITS.oferta}
            value={form.oferta}
            disabled={creating}
            onChange={(e) => set('oferta', e.target.value)}
            placeholder="Ex.: consulta gratuita sobre o certificado ideal"
            {...invalid('oferta')}
          />
          <p className={HINT}>O que a empresa oferece no fim do funil: produto, serviço, consulta ou material.</p>
          <FieldError id="fn-oferta" message={errors.oferta} />
        </div>

        <div className={FIELD}>
          <label className={LABEL} htmlFor="fn-publico">Público (opcional)</label>
          <input
            className={INPUT}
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

        <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px] min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className={FIELD}>
            <label className={LABEL} htmlFor="fn-duracaoDias">Duração, em dias</label>
            <input
              className={`${INPUT} max-w-36`}
              id="fn-duracaoDias"
              type="text"
              inputMode="numeric"
              value={form.duracaoDias}
              disabled={creating}
              onChange={(e) => set('duracaoDias', e.target.value)}
              {...invalid('duracaoDias')}
            />
            <p className={HINT}>
              De {FUNNEL_DAYS.min} a {FUNNEL_DAYS.max}. O padrão é {FUNNEL_DAYS.padrao}.
            </p>
            <FieldError id="fn-duracaoDias" message={errors.duracaoDias} />
          </div>

          <fieldset className={FIELD} disabled={creating}>
            <legend className={LABEL}>Ritmo</legend>
            <div className={SEG} role="radiogroup" aria-label="Ritmo de publicação">
              {FUNNEL_PACES.map((p) => (
                <label key={p} className={SEG_OPT}>
                  <input className={SEG_INPUT} type="radio" name="fn-ritmo" value={p} checked={form.ritmo === p} onChange={() => set('ritmo', p)} />
                  <span className={SEG_PILL}>{FUNNEL_PACE_LABEL[p]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className={FIELD}>
          <label className={LABEL} htmlFor="fn-observacoes">Observações (opcional)</label>
          <textarea
            className={INPUT}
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

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btn('primary')} disabled={creating}>
            {creating ? 'Montando o funil…' : 'Montar o funil'}
          </button>
          {hasFunnels && (
            <button type="button" className={btn('quiet')} disabled={creating} onClick={onCancel}>
              Voltar aos funis
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
