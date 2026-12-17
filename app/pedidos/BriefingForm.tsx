'use client';

import { useState } from 'react';
import { useQueryParam } from '@/lib/use-query-param';
import { BRIEFING_FORMATS, BRIEFING_FORMAT_LABEL, type BriefingFormat } from '@/lib/agents/order-types';
import { BRIEFING_LIMITS } from '@/lib/agents/coordinator';
import { BRIEFING_TEMPLATES, type BriefingTemplate } from '@/lib/agents/order-templates';
import type { Briefing } from '@/lib/agents/task-types';

interface Values {
  objetivo: string;
  tema: string;
  formato: BriefingFormat | '';
  publico: string;
  prazo: string;
  observacoes: string;
}

const EMPTY: Values = { objetivo: '', tema: '', formato: '', publico: '', prazo: '', observacoes: '' };

const STEPS = [
  { id: 'objetivo', titulo: 'O que você quer?' },
  { id: 'tema', titulo: 'Sobre o quê?' },
  { id: 'publico', titulo: 'Para quem e quando?' },
  { id: 'observacoes', titulo: 'Mais alguma coisa?' }
] as const;

export function toBriefing(v: Values): Briefing {
  const text = (s: string) => s.trim();
  return {
    objetivo: text(v.objetivo),
    ...(text(v.tema) ? { tema: text(v.tema) } : {}),
    ...(v.formato ? { formato: v.formato } : {}),
    ...(text(v.publico) ? { publico: text(v.publico) } : {}),
    ...(text(v.prazo) ? { prazo: text(v.prazo) } : {}),
    ...(text(v.observacoes) ? { observacoes: text(v.observacoes) } : {})
  };
}

/** O briefing guiado: quatro passos curtos e um botão. Os modelos prontos já preenchem o objetivo. */
export default function BriefingForm({ busy, onSubmit }: { busy: boolean; onSubmit: (briefing: Briefing) => Promise<boolean> }) {
  const [step, setStep] = useState(0);
  const [typed, setValues] = useState<Values>(EMPTY);
  // O link "Pedir à agência" (ex.: do Analista) abre este formulário com ?objetivo= e ?formato=: só preenche, o dono confere e envia
  const [touched, setTouched] = useState(false);
  const linkedObjective = useQueryParam('objetivo');
  const linkedFormat = useQueryParam('formato');
  const values: Values = touched
    ? typed
    : {
        ...typed,
        objetivo: linkedObjective.slice(0, BRIEFING_LIMITS.objetivo),
        formato: (BRIEFING_FORMATS as readonly string[]).includes(linkedFormat) ? (linkedFormat as BriefingFormat) : ''
      };
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template = BRIEFING_TEMPLATES.find((t) => t.id === templateId);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setTouched(true);
    setValues({ ...values, [key]: value });
  };
  const hasObjective = values.objetivo.trim().length > 0;

  function applyTemplate(t: BriefingTemplate) {
    setTemplateId(t.id);
    setTouched(true);
    setValues({ ...EMPTY, objetivo: t.briefing.objetivo, formato: t.briefing.formato ?? '', publico: t.briefing.publico ?? '' });
    // O modelo já deu o objetivo: falta o tema
    setStep(1);
  }

  async function submit() {
    if (!hasObjective || busy) return;
    const ok = await onSubmit(toBriefing(values));
    if (ok) {
      setTouched(true);
      setValues(EMPTY);
      setTemplateId(null);
      setStep(0);
    }
  }

  const last = step === STEPS.length - 1;

  return (
    <section className="pd-card pd-form" aria-label="Novo pedido à agência">
      <header className="pd-card-head">
        <span className="pn-eyebrow">Novo pedido</span>
        <h2>O que você precisa da agência?</h2>
      </header>

      <div className="pd-templates" role="group" aria-label="Modelos prontos de pedido">
        <span className="pd-sub">Comece por um modelo</span>
        <div className="pd-template-list">
          {BRIEFING_TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="pd-template" aria-pressed={templateId === t.id} disabled={busy} onClick={() => applyTemplate(t)} title={t.descricao}>
              {t.nome}
            </button>
          ))}
        </div>
        {template && <p className="pd-hint">{template.descricao}</p>}
      </div>

      <ol className="pd-steps" aria-label="Passos do briefing">
        {STEPS.map((s, i) => (
          <li key={s.id} data-state={i === step ? 'atual' : i < step ? 'feito' : 'depois'}>
            <button type="button" disabled={busy || (i > 0 && !hasObjective)} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
              <span className="pd-step-n">{i + 1}</span>
              <span className="pd-step-t">{s.titulo}</span>
            </button>
          </li>
        ))}
      </ol>

      <form
        className="pd-fields"
        onSubmit={(e) => {
          e.preventDefault();
          if (last) void submit();
          else if (hasObjective) setStep(step + 1);
        }}
      >
        {step === 0 && (
          <div className="pd-field">
            <label htmlFor="pd-objetivo">Objetivo do pedido</label>
            <textarea
              id="pd-objetivo"
              rows={3}
              maxLength={BRIEFING_LIMITS.objetivo}
              value={values.objetivo}
              disabled={busy}
              onChange={(e) => set('objetivo', e.target.value)}
              placeholder="Ex.: divulgar o certificado e-CNPJ e gerar contatos. Para uma campanha, escreva: campanha de 4 posts sobre..."
            />
            <p className="pd-hint">Uma frase basta. Para vários posts, diga que é uma campanha (até 4 posts por pedido).</p>
          </div>
        )}

        {step === 1 && (
          <>
            <div className="pd-field">
              <label htmlFor="pd-tema">Tema</label>
              <input id="pd-tema" type="text" maxLength={BRIEFING_LIMITS.tema} value={values.tema} disabled={busy} onChange={(e) => set('tema', e.target.value)} placeholder={template ? `Ex.: ${template.temaExemplo}` : 'Ex.: Dia do Cliente'} />
              <p className="pd-hint">Se deixar em branco, a agência usa o objetivo como tema.</p>
            </div>
            <fieldset className="pd-field">
              <legend>Formato</legend>
              <div className="pd-seg" role="radiogroup">
                {[{ value: '' as const, label: 'A agência escolhe' }, ...BRIEFING_FORMATS.map((f) => ({ value: f, label: BRIEFING_FORMAT_LABEL[f] }))].map((o) => (
                  <label key={o.value || 'auto'} className="pd-seg-opt">
                    <input type="radio" name="pd-formato" value={o.value} checked={values.formato === o.value} disabled={busy} onChange={() => set('formato', o.value)} />
                    <span>{o.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && (
          <>
            <div className="pd-field">
              <label htmlFor="pd-publico">Público</label>
              <input id="pd-publico" type="text" maxLength={BRIEFING_LIMITS.publico} value={values.publico} disabled={busy} onChange={(e) => set('publico', e.target.value)} placeholder="Ex.: contadores e donos de pequenas empresas" />
            </div>
            <div className="pd-field">
              <label htmlFor="pd-prazo">Data de publicação desejada</label>
              <input id="pd-prazo" type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(values.prazo) ? values.prazo : ''} disabled={busy} onChange={(e) => set('prazo', e.target.value)} />
              <p className="pd-hint">Opcional. Serve de referência para o texto; nada é agendado.</p>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="pd-field">
              <label htmlFor="pd-obs">Observações</label>
              <textarea id="pd-obs" rows={3} maxLength={BRIEFING_LIMITS.observacoes} value={values.observacoes} disabled={busy} onChange={(e) => set('observacoes', e.target.value)} placeholder="Ex.: não falar de preço; citar o atendimento por WhatsApp" />
            </div>
            <dl className="pd-summary" aria-label="Resumo do pedido">
              <div>
                <dt>Objetivo</dt>
                <dd>{values.objetivo.trim() || '—'}</dd>
              </div>
              <div>
                <dt>Tema</dt>
                <dd>{values.tema.trim() || 'o próprio objetivo'}</dd>
              </div>
              <div>
                <dt>Formato</dt>
                <dd>{values.formato ? BRIEFING_FORMAT_LABEL[values.formato] : 'a agência escolhe'}</dd>
              </div>
            </dl>
          </>
        )}

        <div className="pd-actions">
          {step > 0 && (
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setStep(step - 1)}>
              Voltar
            </button>
          )}
          {!last ? (
            <button type="submit" className="btn btn-primary" disabled={busy || !hasObjective}>
              Continuar
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={busy || !hasObjective}>
              {busy ? 'A agência está trabalhando…' : 'Pedir à agência'}
            </button>
          )}
          {!last && hasObjective && step >= 1 && (
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void submit()}>
              Pedir agora
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
