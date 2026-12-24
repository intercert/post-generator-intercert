'use client';

import { useRef, useState } from 'react';
import { BRIEFING_FORMATS, BRIEFING_FORMAT_LABEL } from '@/lib/agents/order-types';
import { BRIEFING_LIMITS } from '@/lib/agents/coordinator';
import { BRIEFING_TEMPLATES, type BriefingTemplate } from '@/lib/agents/order-templates';
import { EYEBROW, btn } from '@/styles/agencia';
import { CP_MORE, CP_MORE_BODY, CP_MORE_HINT, CP_MORE_SUMMARY } from '@/styles/criar-post';
import { ACTIONS, CARD, FIELD, HINT, INPUT, LABEL, RADIO, SEG, SEG_OPT, SEG_PILL } from '@/styles/pedidos';
import { toBriefing } from '../../modes';
import GoalField from '../GoalField';
import TopicBlock from '../TopicBlock';
import type { BriefingFormProps } from './types';

const EMPTY_EXTRAS = { publico: '', prazo: '', observacoes: '' };

/** O pedido à equipe: tema e objetivo, o formato e um botão. Público, data e observações ficam recolhidos. */
export default function BriefingForm({ busy, tema, objetivo, formato, onTema, onObjetivo, onFormato, onSubmit }: BriefingFormProps) {
  const [extras, setExtras] = useState(EMPTY_EXTRAS);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template = BRIEFING_TEMPLATES.find((t) => t.id === templateId);
  const form = useRef<HTMLFormElement>(null);

  // O tema do post pode ser maior do que o pedido aceita: avisa em vez de cortar o que o dono escreveu
  const tooLong = tema.trim().length > BRIEFING_LIMITS.tema;
  const ready = (tema.trim() || objetivo.trim()) !== '' && !tooLong;

  const set = (patch: Partial<typeof EMPTY_EXTRAS>) => setExtras((e) => ({ ...e, ...patch }));

  function applyTemplate(t: BriefingTemplate) {
    setTemplateId(t.id);
    onObjetivo(t.briefing.objetivo);
    onFormato(t.briefing.formato ?? '');
    set({ publico: t.briefing.publico ?? '' });
  }

  async function submit() {
    if (!ready || busy) return;
    const ok = await onSubmit(toBriefing(tema, objetivo, { ...extras, formato }));
    if (ok) {
      setExtras(EMPTY_EXTRAS);
      setTemplateId(null);
    }
  }

  return (
    <section className={`${CARD} gap-4`} aria-label="Novo pedido à equipe">
      <header>
        <span className={EYEBROW}>Novo pedido</span>
        <h2 className="mt-1 font-display text-[1.25rem] font-semibold">O que você precisa da equipe?</h2>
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

      <form
        ref={form}
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TopicBlock
          id="pd-tema"
          rows={2}
          topic={tema}
          disabled={busy}
          onTopic={onTema}
          onSubmit={() => form.current?.requestSubmit()}
          placeholder={template ? `Ex.: ${template.temaExemplo}` : 'Ex.: Dia do Cliente'}
        />
        {tooLong && (
          <p className="text-danger text-[0.8125rem]" role="alert">
            Para pedir à equipe, o tema vai até {BRIEFING_LIMITS.tema} caracteres. Encurte o tema e use as observações para o resto.
          </p>
        )}

        <GoalField
          id="pd-objetivo"
          value={objetivo}
          disabled={busy}
          onChange={onObjetivo}
          hint="Para vários posts, diga que é uma campanha (até 4 posts por pedido)."
        />

        <fieldset className={FIELD}>
          <legend className={LABEL}>Formato</legend>
          <div className={SEG} role="radiogroup">
            {[{ value: '' as const, label: 'A equipe escolhe' }, ...BRIEFING_FORMATS.map((f) => ({ value: f, label: BRIEFING_FORMAT_LABEL[f] }))].map((o) => (
              <label key={o.value || 'auto'} className={SEG_OPT}>
                <input className={RADIO} type="radio" name="pd-formato" value={o.value} checked={formato === o.value} disabled={busy} onChange={() => onFormato(o.value)} />
                <span className={SEG_PILL}>{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <details className={CP_MORE}>
          <summary className={CP_MORE_SUMMARY}>
            <span>Mais detalhes</span>
            <span className={CP_MORE_HINT}>público, data e observações</span>
          </summary>
          <div className={CP_MORE_BODY}>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-publico">Público</label>
              <input className={INPUT} id="pd-publico" type="text" maxLength={BRIEFING_LIMITS.publico} value={extras.publico} disabled={busy} onChange={(e) => set({ publico: e.target.value })} placeholder="Ex.: contadores e donos de pequenas empresas" />
            </div>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-prazo">Data de publicação desejada</label>
              <input className={INPUT} id="pd-prazo" type="date" value={extras.prazo} disabled={busy} onChange={(e) => set({ prazo: e.target.value })} />
              <p className={HINT}>Serve de referência para o texto; nada é agendado.</p>
            </div>
            <div className={FIELD}>
              <label className={LABEL} htmlFor="pd-obs">Observações</label>
              <textarea className={INPUT} id="pd-obs" rows={3} maxLength={BRIEFING_LIMITS.observacoes} value={extras.observacoes} disabled={busy} onChange={(e) => set({ observacoes: e.target.value })} placeholder="Ex.: não falar de preço; citar o atendimento por WhatsApp" />
            </div>
          </div>
        </details>

        <div className={ACTIONS}>
          <button type="submit" className={btn('primary', 'wide')} disabled={busy || !ready}>
            {busy ? 'A equipe está trabalhando…' : 'Pedir à equipe'}
          </button>
        </div>
      </form>
    </section>
  );
}
