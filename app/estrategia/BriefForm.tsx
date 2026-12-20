'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CARD, FIELD, FIELD_INPUT, HINT, LABEL, btn } from '@/app/_agencia/ui';
import { STRATEGY_LIMITS, type StrategyBrief } from '@/lib/strategy/types';
import { readPrefill } from '@/lib/handoff/planning';
import { usePrefill } from '@/lib/handoff/use-prefill';
import { briefFromForm, DETAIL_FIELDS, EMPTY_FORM, EXAMPLES, type BriefForm } from '@/lib/strategy/view';

const BAR = 'h-2.5 rounded-[5px] bg-accent opacity-35 animate-pulse motion-reduce:animate-none';

/** O pedido do dono: a intenção e, recolhidos, os detalhes opcionais. Fica montado durante a espera para não perder o texto. */
export default function BriefFormView({
  creating,
  error,
  canCancel,
  onSubmit,
  onCancel
}: {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (brief: StrategyBrief) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<BriefForm>(EMPTY_FORM);
  const [invalid, setInvalid] = useState<string | null>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const message = invalid ?? error;

  // Vindo da Pesquisa (?intencao=), o texto chega preenchido
  usePrefill(
    (params) => readPrefill(params, { intencao: STRATEGY_LIMITS.intencao }),
    ({ intencao }) => setForm((f) => ({ ...f, intencao: intencao! }))
  );

  // Falhou depois de uma espera longa: leva o olhar (e o leitor de tela) até a mensagem
  useEffect(() => {
    if (error && !creating) errorBox.current?.focus();
  }, [error, creating]);

  const set = (key: keyof BriefForm, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setInvalid(null);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    const result = briefFromForm(form);
    if (!result.ok) {
      setInvalid(result.error);
      return;
    }
    onSubmit(result.brief);
  }

  return (
    <section className={`${CARD} gap-4 max-w-[52rem]`} aria-label="Nova estratégia" aria-busy={creating}>
      {creating && (
        <div className="flex flex-col gap-2.5 px-4 py-3.5 border border-dashed border-accent rounded-(--radius-control) bg-accent-wash" role="status">
          <p className="font-semibold">Montando a sua estratégia…</p>
          <p className={HINT}>A IA está desenhando as camadas do funil. Pode levar alguns instantes: deixe esta tela aberta.</p>
          <div className="flex flex-col items-center gap-1" aria-hidden="true">
            <i className={`${BAR} w-full`} />
            <i className={`${BAR} w-[80%]`} />
            <i className={`${BAR} w-[60%]`} />
          </div>
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={submit} noValidate hidden={creating}>
        {message && (
          <p className="px-4 py-3 border border-danger rounded-(--radius-control) bg-danger-wash text-[0.875rem]" role="alert" tabIndex={-1} ref={errorBox}>
            {message}
          </p>
        )}

        <div className={FIELD}>
          <label className="font-display text-[1.25rem] font-semibold" htmlFor="es-intencao">
            O que você quer vender ou divulgar?
          </label>
          <textarea
            id="es-intencao"
            className={`${FIELD_INPUT} min-h-32 resize-y`}
            rows={4}
            maxLength={STRATEGY_LIMITS.intencao}
            value={form.intencao}
            onChange={(e) => set('intencao', e.target.value)}
            placeholder="Ex.: chamar o pessoal para renovar o certificado no site, com desconto"
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Exemplos">
            <span className={HINT}>Exemplos:</span>
            {EXAMPLES.map((example) => (
              <button key={example.label} type="button" className={btn('quiet', 'sm')} onClick={() => set('intencao', example.texto)}>
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <details className="border border-line rounded-(--radius-control) px-3.5 py-2.5">
          <summary className="cursor-pointer text-[0.875rem] font-semibold">Detalhes (opcional)</summary>
          <p className={`${HINT} mt-2`}>O que você não informar não é inventado: vira um aviso na estratégia.</p>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 mt-3 min-[640px]:grid-cols-2">
            {DETAIL_FIELDS.map((field) => (
              <div key={field.key} className={FIELD}>
                <label className={LABEL} htmlFor={`es-${field.key}`}>
                  {field.label}
                </label>
                <input
                  id={`es-${field.key}`}
                  type="text"
                  className={FIELD_INPUT}
                  maxLength={STRATEGY_LIMITS.campo}
                  value={form[field.key]}
                  onChange={(e) => set(field.key, e.target.value)}
                  placeholder={field.placeholder}
                />
              </div>
            ))}
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btn('primary')}>
            Montar estratégia
          </button>
          {canCancel && (
            <button type="button" className={btn('quiet')} onClick={onCancel}>
              Voltar às estratégias
            </button>
          )}
        </div>
        <p className={HINT}>A estratégia só planeja: nada é enviado, anunciado ou publicado sozinho.</p>
      </form>
    </section>
  );
}
