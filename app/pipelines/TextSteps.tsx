'use client';

import { useState } from 'react';
import { FIELD, HINT, LABEL, btn } from '@/app/_agencia/ui';
import CopyButton from '@/app/estrategia/CopyButton';
import type { PipelineView } from '@/lib/pipeline/types';
import { isDemoId } from '@/lib/pipeline-screen';
import CalendarStep from './CalendarStep';
import { patchPipeline } from './store';
import { ApproveButton, ErrorLine, INPUT, StepCard, TEXTAREA, useAction } from './ui';

// Os passos de texto: 2 (postagem), 3 (captura) e 4 (atendimento).

const POST_FIELDS = [
  ['legenda', 'Legenda'],
  ['cta', 'Chamada para ação (CTA)'],
  ['verba', 'Verba (sugestão: o anúncio é criado por você na Meta)'],
  ['publico', 'Público'],
  ['quando', 'Quando publicar']
] as const;

export function PostStep({ pipeline }: { pipeline: PipelineView }) {
  // Só o que foi editado; o resto segue o que está gravado (inclusive uma sugestão aplicada)
  const [draft, setDraft] = useState<Partial<PipelineView['postagem']>>({});
  const { busy, error, run } = useAction();
  const value = { ...pipeline.postagem, ...draft };
  const dirty = POST_FIELDS.some(([k]) => value[k] !== pipeline.postagem[k]);

  async function send(aprovado?: boolean) {
    const ok = await run(() =>
      patchPipeline(pipeline.id, {
        ...(dirty ? { postagem: draft } : {}),
        ...(aprovado === undefined ? {} : { aprovar: { passo: 'postagem', aprovado } })
      })
    );
    if (ok) setDraft({});
  }

  return (
    <StepCard pipeline={pipeline} step="postagem">
      {POST_FIELDS.map(([key, label]) => (
        <label key={key} className={FIELD}>
          <span className={LABEL}>{label}</span>
          {key === 'legenda' ? (
            <textarea className={`${TEXTAREA} min-h-36`} value={value[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          ) : (
            <input className={INPUT} value={value[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          )}
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton approved={pipeline.aprovados.includes('postagem')} disabled={busy} onApprove={(a) => void send(a)} />
        {dirty && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void send()}>
            Salvar alterações
          </button>
        )}
        <span className="inline-flex items-center gap-2">
          <CopyButton text={value.legenda} label="a legenda" />
          <span className={HINT}>legenda</span>
        </span>
      </div>
      {/* A arte e os textos do exemplo são inventados: não vão para o calendário de verdade */}
      {!isDemoId(pipeline.id) && <CalendarStep pipeline={pipeline} post={value} />}
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}

export function CaptureStep({ pipeline }: { pipeline: PipelineView }) {
  const [onde, setOnde] = useState<string | null>(null);
  const [campos, setCampos] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const dirty = onde !== null || campos !== null;

  async function send(aprovado?: boolean) {
    const captura = {
      ...(onde === null ? {} : { onde }),
      ...(campos === null ? {} : { campos: campos.split('\n').map((c) => c.trim()).filter(Boolean) })
    };
    const ok = await run(() =>
      patchPipeline(pipeline.id, { ...(dirty ? { captura } : {}), ...(aprovado === undefined ? {} : { aprovar: { passo: 'captura', aprovado } }) })
    );
    if (ok) {
      setOnde(null);
      setCampos(null);
    }
  }

  return (
    <StepCard pipeline={pipeline} step="captura">
      <label className={FIELD}>
        <span className={LABEL}>Onde os contatos chegam</span>
        <input className={INPUT} value={onde ?? pipeline.captura.onde} disabled={busy} onChange={(e) => setOnde(e.target.value)} />
      </label>
      <label className={FIELD}>
        <span className={LABEL}>Dados pedidos (um por linha)</span>
        <textarea className={TEXTAREA} value={campos ?? pipeline.captura.campos.join('\n')} disabled={busy} onChange={(e) => setCampos(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton approved={pipeline.aprovados.includes('captura')} disabled={busy} onApprove={(a) => void send(a)} />
        {dirty && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void send()}>
            Salvar alterações
          </button>
        )}
      </div>
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}

export function ServiceStep({ pipeline }: { pipeline: PipelineView }) {
  const { busy, error, run } = useAction();
  const { mensagens, objecoes } = pipeline.atendimento;
  const items = [
    ...mensagens.map((m) => ({ title: m.titulo, text: m.texto, label: `a mensagem ${m.titulo}` })),
    ...objecoes.map((o) => ({ title: `Se disserem: ${o.objecao}`, text: o.resposta, label: `a resposta para ${o.objecao}` }))
  ];
  return (
    <StepCard pipeline={pipeline} step="atendimento">
      {items.length === 0 && <p className={HINT}>A estratégia não trouxe mensagens para este passo.</p>}
      {items.map((item, i) => (
        <div key={i} className="flex flex-col gap-2 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{item.title}</h3>
            <CopyButton text={item.text} label={item.label} />
          </div>
          <p className="text-[0.875rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.text}</p>
        </div>
      ))}
      <div>
        <ApproveButton
          approved={pipeline.aprovados.includes('atendimento')}
          disabled={busy}
          onApprove={(aprovado) => void run(() => patchPipeline(pipeline.id, { aprovar: { passo: 'atendimento', aprovado } }))}
        />
      </div>
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}
