'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CARD, FIELD, FIELD_INPUT, HINT, LABEL, btn } from '@/app/_agencia/ui';
import { parseResearchRequest } from '@/lib/research/request';
import { RESEARCH_LIMITS, type ResearchRequest } from '@/lib/research/types';
import { EXAMPLES } from '@/lib/research/view';

const EMPTY = { pergunta: '', concorrentes: '', regiao: '', palavrasChave: '' };

/** O pedido do dono. Fica montado durante a espera para não perder o texto. */
export default function ResearchForm({
  creating,
  error,
  canCancel,
  onSubmit,
  onCancel
}: {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (request: ResearchRequest) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [invalid, setInvalid] = useState<string | null>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const message = invalid ?? error;

  useEffect(() => {
    if (error && !creating) errorBox.current?.focus();
  }, [error, creating]);

  const set = (key: keyof typeof EMPTY, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setInvalid(null);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    try {
      onSubmit(parseResearchRequest(form));
    } catch (problem) {
      setInvalid(problem instanceof Error ? problem.message : 'Confira o pedido.');
    }
  }

  return (
    <section className={`${CARD} gap-4 max-w-[52rem]`} aria-label="Nova pesquisa" aria-busy={creating}>
      {creating && (
        <div className="flex flex-col gap-2.5 px-4 py-3.5 border border-dashed border-accent rounded-(--radius-control) bg-accent-wash" role="status">
          <p className="font-semibold">Pesquisando na web…</p>
          <p className={HINT}>A IA está lendo as fontes e montando o relatório. Pode levar alguns minutos: deixe esta tela aberta.</p>
          <i className="h-2.5 rounded-[5px] bg-accent opacity-35 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={submit} noValidate hidden={creating}>
        {message && (
          <p className="px-4 py-3 border border-danger rounded-(--radius-control) bg-danger-wash text-[0.875rem]" role="alert" tabIndex={-1} ref={errorBox}>
            {message}
          </p>
        )}

        <div className={FIELD}>
          <label className="font-display text-[1.25rem] font-semibold" htmlFor="pe-pergunta">
            O que você quer saber?
          </label>
          <textarea
            id="pe-pergunta"
            className={`${FIELD_INPUT} min-h-28 resize-y`}
            rows={3}
            maxLength={RESEARCH_LIMITS.pergunta}
            value={form.pergunta}
            onChange={(e) => set('pergunta', e.target.value)}
            placeholder="Ex.: certificado digital para pequenas empresas em Goiânia"
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Exemplos">
            <span className={HINT}>Exemplos:</span>
            {EXAMPLES.map((example) => (
              <button key={example.label} type="button" className={btn('quiet', 'sm')} onClick={() => set('pergunta', example.texto)}>
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <div className={FIELD}>
          <label className={LABEL} htmlFor="pe-palavras">
            Palavras-chave (opcional)
          </label>
          <input id="pe-palavras" type="text" className={FIELD_INPUT} maxLength={RESEARCH_LIMITS.palavrasChave} value={form.palavrasChave} onChange={(e) => set('palavrasChave', e.target.value)} placeholder="Ex.: certificado digital, renovar e-CNPJ" />
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[640px]:grid-cols-2">
          <div className={FIELD}>
            <label className={LABEL} htmlFor="pe-concorrentes">
              Concorrentes (opcional)
            </label>
            <input id="pe-concorrentes" type="text" className={FIELD_INPUT} maxLength={RESEARCH_LIMITS.concorrentes} value={form.concorrentes} onChange={(e) => set('concorrentes', e.target.value)} placeholder="Nomes ou sites" />
          </div>
          <div className={FIELD}>
            <label className={LABEL} htmlFor="pe-regiao">
              Região (opcional)
            </label>
            <input id="pe-regiao" type="text" className={FIELD_INPUT} maxLength={RESEARCH_LIMITS.regiao} value={form.regiao} onChange={(e) => set('regiao', e.target.value)} placeholder="Ex.: Goiânia e região" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btn('primary')}>
            Pesquisar
          </button>
          {canCancel && (
            <button type="button" className={btn('quiet')} onClick={onCancel}>
              Voltar às pesquisas
            </button>
          )}
        </div>
        <p className={HINT}>A pesquisa usa a busca na web da IA e conta no seu teto de gasto. Nada é publicado.</p>
      </form>
    </section>
  );
}
