'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CARD, FIELD, HINT, LABEL, SEG, SEG_INPUT, SEG_OPT, SEG_PILL, btn } from '@/styles/agencia';
import { VIDEO_DURATIONS, VIDEO_FORMATS, VIDEO_FORMAT_LABELS, VIDEO_LIMITS, VIDEO_RATIOS, type VideoBrief } from '@/lib/video/types';
import { VIDEO_STYLES, VIDEO_STYLE_IDS } from '@/lib/video/styles';
import { EXAMPLES } from '@/lib/video/view';
import { videoRequest } from '../../modes';
import GoalField from '../GoalField';
import TopicBlock from '../TopicBlock';
import type { ChoiceProps, BriefFormProps } from './types';

/** Opções em pílula; a primeira ("A IA decide") manda o campo vazio. */
function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange
}: ChoiceProps<T>) {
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

/** O pedido do dono: tema, objetivo e as opções. Fica montado durante a espera para não perder o que foi escolhido. */
export default function BriefForm({
  tema,
  objetivo,
  onTema,
  onObjetivo,
  creating,
  error,
  canCancel,
  onSubmit,
  onCancel
}: BriefFormProps) {
  const [brief, setBrief] = useState<Omit<VideoBrief, 'pedido'>>({});
  const [invalid, setInvalid] = useState<string | null>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const message = invalid ?? error;

  // Falhou depois de uma espera longa: leva o olhar (e o leitor de tela) até a mensagem
  useEffect(() => {
    if (error && !creating) errorBox.current?.focus();
  }, [error, creating]);

  const set = (patch: Partial<Omit<VideoBrief, 'pedido'>>) => {
    setBrief((b) => ({ ...b, ...patch }));
    setInvalid(null);
  };

  const changeTema = (value: string) => {
    onTema(value);
    setInvalid(null);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    const pedido = videoRequest(tema, objetivo);
    if (!pedido) {
      setInvalid('Conte que vídeo você quer.');
      return;
    }
    if (pedido.length > VIDEO_LIMITS.pedido) {
      setInvalid(`O tema e o objetivo juntos vão até ${VIDEO_LIMITS.pedido} caracteres. Encurte um deles.`);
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

      <form ref={form} className="flex flex-col gap-4" onSubmit={submit} noValidate hidden={creating}>
        {message && (
          <p className="px-4 py-3 border border-danger rounded-(--radius-control) bg-danger-wash text-[0.875rem]" role="alert" tabIndex={-1} ref={errorBox}>
            {message}
          </p>
        )}

        <h2 className="font-display text-[1.25rem] font-semibold">Que vídeo você quer?</h2>
        <div className="flex flex-col gap-2">
          <TopicBlock
            id="ro-tema"
            topic={tema}
            maxLength={VIDEO_LIMITS.pedido}
            onTopic={changeTema}
            onSubmit={() => form.current?.requestSubmit()}
            placeholder="Ex.: vídeo motion de 30s chamando para renovar o certificado com desconto"
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Exemplos">
            <span className={HINT}>Exemplos:</span>
            {EXAMPLES.map((example) => (
              <button key={example.label} type="button" className={btn('quiet', 'sm')} onClick={() => changeTema(example.texto)}>
                {example.label}
              </button>
            ))}
          </div>
        </div>
        <GoalField id="ro-objetivo" value={objetivo} onChange={onObjetivo} />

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
