'use client';

import { useState } from 'react';
import { useQueryParam } from '@/hooks/use-query-param';
import { BRIEFING_FORMATS, BRIEFING_FORMAT_LABEL, type BriefingFormat } from '@/lib/agents/order-types';
import { BRIEFING_LIMITS } from '@/lib/agents/coordinator';
import { BRIEFING_TEMPLATES, type BriefingTemplate } from '@/lib/agents/order-templates';
import type { Briefing } from '@/lib/agents/task-types';
import { EYEBROW, btn } from '@/styles/agencia';
import { ACTIONS, CARD, FIELD, HINT, INPUT, LABEL, RADIO, SEG, SEG_OPT, SEG_PILL } from '@/styles/pedidos';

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
    <section className={`${CARD} gap-4`} aria-label="Novo pedido à agência">
      <header>
        <span className={EYEBROW}>Novo pedido</span>
        <h2 className="mt-1 font-display text-[1.25rem] font-semibold">O que você precisa da agência?</h2>
      </header>

      <div className="flex flex-col gap-2" role="group" aria-label="Modelos prontos de pedido">
        <span className="text-muted text-[0.8125rem]">Comece por um modelo</span>
        <div className="flex flex-wrap gap-2">
          {BRIEFING_TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="px-3.5 py-1.5 border border-line rounded-full bg-surface-high text-ink text-[0.8125rem] font-medium cursor-pointer transition-[border-color,background-color] duration-160 ease-[ease-out] hover:not-disabled:border-line-strong aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:text-accent-text disabled:cursor-not-allowed disabled:opacity-55" aria-pressed={templateId === t.id} disabled={busy} onClick={() => applyTemplate(t)} title={t.descricao}>
              {t.nome}
            </button>
          ))}
        </div>
        {template && <p className={HINT}>{template.descricao}</p>}
      </div>

      <ol className="grid grid-cols-4 gap-1.5 m-0 p-0 list-none max-[641px]:grid-cols-2" aria-label="Passos do briefing">
        {STEPS.map((s, i) => (
          <li key={s.id} className="group" data-state={i === step ? 'atual' : i < step ? 'feito' : 'depois'}>
            <button
              type="button"
              className="flex flex-col items-start gap-1 w-full pt-2 border-t-[3px] border-t-line bg-transparent text-muted text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 group-data-[state=feito]:border-t-accent group-data-[state=atual]:border-t-accent group-data-[state=atual]:text-ink"
              disabled={busy || (i > 0 && !hasObjective)} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
              <span className="font-mono text-[0.6875rem] tracking-[0.06em]">{i + 1}</span>
              <span className="text-[0.8125rem] font-medium leading-[1.25]">{s.titulo}</span>
            </button>
          </li>
        ))}
      </ol>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (last) void submit();
          else if (hasObjective) setStep(step + 1);
        }}
      >
        {step === 0 && (
          <div className={FIELD}>
            <label className={LABEL} htmlFor="pd-objetivo">Objetivo do pedido</label>
            <textarea
              className={INPUT}
              id="pd-objetivo"
              rows={3}
              maxLength={BRIEFING_LIMITS.objetivo}
              value={values.objetivo}
              disabled={busy}
              onChange={(e) => set('objetivo', e.target.value)}
              placeholder="Ex.: divulgar o certificado e-CNPJ e gerar contatos. Para uma campanha, escreva: campanha de 4 posts sobre..."
            />
            <p className={HINT}>Uma frase basta. Para vários posts, diga que é uma campanha (até 4 posts por pedido).</p>
          </div>
        )}

        {step === 1 && (
          <>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-tema">Tema</label>
              <input className={INPUT} id="pd-tema" type="text" maxLength={BRIEFING_LIMITS.tema} value={values.tema} disabled={busy} onChange={(e) => set('tema', e.target.value)} placeholder={template ? `Ex.: ${template.temaExemplo}` : 'Ex.: Dia do Cliente'} />
              <p className={HINT}>Se deixar em branco, a agência usa o objetivo como tema.</p>
            </div>
            <fieldset className={FIELD}>
              <legend className={LABEL}>Formato</legend>
              <div className={SEG} role="radiogroup">
                {[{ value: '' as const, label: 'A agência escolhe' }, ...BRIEFING_FORMATS.map((f) => ({ value: f, label: BRIEFING_FORMAT_LABEL[f] }))].map((o) => (
                  <label key={o.value || 'auto'} className={SEG_OPT}>
                    <input className={RADIO} type="radio" name="pd-formato" value={o.value} checked={values.formato === o.value} disabled={busy} onChange={() => set('formato', o.value)} />
                    <span className={SEG_PILL}>{o.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && (
          <>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-publico">Público</label>
              <input className={INPUT} id="pd-publico" type="text" maxLength={BRIEFING_LIMITS.publico} value={values.publico} disabled={busy} onChange={(e) => set('publico', e.target.value)} placeholder="Ex.: contadores e donos de pequenas empresas" />
            </div>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-prazo">Data de publicação desejada</label>
              <input className={INPUT} id="pd-prazo" type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(values.prazo) ? values.prazo : ''} disabled={busy} onChange={(e) => set('prazo', e.target.value)} />
              <p className={HINT}>Opcional. Serve de referência para o texto; nada é agendado.</p>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-obs">Observações</label>
              <textarea className={INPUT} id="pd-obs" rows={3} maxLength={BRIEFING_LIMITS.observacoes} value={values.observacoes} disabled={busy} onChange={(e) => set('observacoes', e.target.value)} placeholder="Ex.: não falar de preço; citar o atendimento por WhatsApp" />
            </div>
            <dl className="flex flex-col gap-1.5 p-3 border border-dashed border-line-strong rounded-(--radius-control) text-[0.8125rem]" aria-label="Resumo do pedido">
              <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
                <dt className="text-muted">Objetivo</dt>
                <dd className="[overflow-wrap:anywhere]">{values.objetivo.trim() || '—'}</dd>
              </div>
              <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
                <dt className="text-muted">Tema</dt>
                <dd className="[overflow-wrap:anywhere]">{values.tema.trim() || 'o próprio objetivo'}</dd>
              </div>
              <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
                <dt className="text-muted">Formato</dt>
                <dd className="[overflow-wrap:anywhere]">{values.formato ? BRIEFING_FORMAT_LABEL[values.formato] : 'a agência escolhe'}</dd>
              </div>
            </dl>
          </>
        )}

        <div className={ACTIONS}>
          {step > 0 && (
            <button type="button" className={btn('quiet')} disabled={busy} onClick={() => setStep(step - 1)}>
              Voltar
            </button>
          )}
          {!last ? (
            <button type="submit" className={btn('primary')} disabled={busy || !hasObjective}>
              Continuar
            </button>
          ) : (
            <button type="submit" className={btn('primary')} disabled={busy || !hasObjective}>
              {busy ? 'A agência está trabalhando…' : 'Pedir à agência'}
            </button>
          )}
          {!last && hasObjective && step >= 1 && (
            <button type="button" className={btn('quiet')} disabled={busy} onClick={() => void submit()}>
              Pedir agora
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
