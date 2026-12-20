'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CARD, FIELD, FIELD_INPUT, HINT, LABEL, SEG, SEG_INPUT, SEG_OPT, SEG_PILL, btn } from '@/app/_agencia/ui';
import { VIDEO_DURATIONS, VIDEO_FORMATS, VIDEO_FORMAT_LABELS, VIDEO_LIMITS, VIDEO_RATIOS, type VideoBrief } from '@/lib/video/types';
import { VIDEO_STYLES, VIDEO_STYLE_IDS } from '@/lib/video/styles';
import { EXAMPLES } from '@/lib/video/view';
import { readPrefill } from '@/lib/handoff/planning';
import { usePrefill } from '@/lib/handoff/use-prefill';

/** Opções em pílula; a primeira ("A IA decide") manda o campo vazio. */
function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  const all: { value: T | undefined; label: string }[] = [{ value: undefined, label: 'A IA decide' }, ...options];
  return (
    <fieldset className={`${FIELD} m-0 p-0 border-0`}>
      <legend className={`${LABEL} mb-1.5`}>{legend}</legend>
      <div className={SEG}>
        {all.map((option) => (
          <label key={option.label} className={SEG_OPT}>
            <input type="radio" name={name} className={SEG_INPUT} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span className={SEG_PILL}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** O pedido do dono: a frase e as opções. Fica montado durante a espera para não perder o texto. */
export default function BriefForm({
  creating,
  error,
  canCancel,
  onSubmit,
  onCancel
}: {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (brief: VideoBrief) => void;
  onCancel: () => void;
}) {
  const [brief, setBrief] = useState<VideoBrief>({ pedido: '' });
  const [invalid, setInvalid] = useState<string | null>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const message = invalid ?? error;

  // Vindo de outra tela (?pedido=), o texto chega preenchido
  usePrefill(
    (params) => readPrefill(params, { pedido: VIDEO_LIMITS.pedido }),
    ({ pedido }) => setBrief((b) => ({ ...b, pedido: pedido! }))
  );

  // Falhou depois de uma espera longa: leva o olhar (e o leitor de tela) até a mensagem
  useEffect(() => {
    if (error && !creating) errorBox.current?.focus();
  }, [error, creating]);

  const set = (patch: Partial<VideoBrief>) => {
    setBrief((b) => ({ ...b, ...patch }));
    setInvalid(null);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    const pedido = brief.pedido.trim();
    if (!pedido) {
      setInvalid('Conte que vídeo você quer.');
      return;
    }
    onSubmit({ ...brief, pedido });
  }

  return (
    <section className={`${CARD} gap-4 max-w-[52rem]`} aria-label="Novo roteiro" aria-busy={creating}>
      {creating && (
        <div className="flex flex-col gap-2 px-4 py-3.5 border border-dashed border-accent rounded-(--radius-control) bg-accent-wash" role="status">
          <p className="font-semibold">Escrevendo o seu roteiro…</p>
          <p className={HINT}>A IA está montando as cenas. Pode levar alguns instantes: deixe esta tela aberta.</p>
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
          <label className="font-display text-[1.25rem] font-semibold" htmlFor="ro-pedido">
            Que vídeo você quer?
          </label>
          <textarea
            id="ro-pedido"
            className={`${FIELD_INPUT} min-h-32 resize-y`}
            rows={4}
            maxLength={VIDEO_LIMITS.pedido}
            value={brief.pedido}
            onChange={(e) => set({ pedido: e.target.value })}
            placeholder="Ex.: vídeo motion de 30s chamando para renovar o certificado com desconto"
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Exemplos">
            <span className={HINT}>Exemplos:</span>
            {EXAMPLES.map((example) => (
              <button key={example.label} type="button" className={btn('quiet', 'sm')} onClick={() => set({ pedido: example.texto })}>
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <Choice legend="Estilo" name="estilo" value={brief.estilo} onChange={(estilo) => set({ estilo })} options={VIDEO_STYLE_IDS.map((id) => ({ value: id, label: VIDEO_STYLES[id].nome }))} />
        <p className={HINT}>{brief.estilo ? `Bom para ${VIDEO_STYLES[brief.estilo].quando}.` : 'Sem escolher, a IA indica o melhor estilo para o seu pedido e explica o motivo.'}</p>
        <Choice legend="Formato" name="formato" value={brief.formato} onChange={(formato) => set({ formato })} options={VIDEO_FORMATS.map((f) => ({ value: f, label: VIDEO_FORMAT_LABELS[f] }))} />
        <Choice legend="Duração" name="duracao" value={brief.duracao} onChange={(duracao) => set({ duracao })} options={VIDEO_DURATIONS.map((d) => ({ value: d, label: `${d}s` }))} />
        <Choice legend="Proporção" name="proporcao" value={brief.proporcao} onChange={(proporcao) => set({ proporcao })} options={VIDEO_RATIOS.map((r) => ({ value: r, label: r }))} />

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btn('primary')}>
            Escrever roteiro
          </button>
          {canCancel && (
            <button type="button" className={btn('quiet')} onClick={onCancel}>
              Voltar aos roteiros
            </button>
          )}
        </div>
        <p className={HINT}>Sai só o roteiro: nenhum vídeo é gravado nem publicado. Preço, desconto, prazo e link que você não informar não são inventados.</p>
      </form>
    </section>
  );
}
