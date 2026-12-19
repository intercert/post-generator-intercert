'use client';

import type { FunnelPieceEdit, FunnelState } from '@/lib/agents/funnel-types';
import { countsLine, type SendBatch, type StageGroup } from '@/lib/agents/funnel-view';
import { EYEBROW, btn } from '@/app/_agencia/ui';
import PieceCard from './PieceCard';
import { DD, DT, HINT } from './ui';

/** Uma das quatro faixas do funil: o que a etapa busca, o que dizer, como medir e as peças. */
export default function StageBand({
  group,
  index,
  estado,
  duracaoDias,
  pecasPorEnviar,
  sending,
  busy,
  writing,
  onSend,
  onWrite,
  onSave
}: {
  group: StageGroup;
  index: number;
  estado: FunnelState;
  duracaoDias: number | null;
  /** O envio desta etapa, para decidir o botão "Enviar". */
  pecasPorEnviar: SendBatch;
  sending: boolean;
  /** Há um envio em andamento em outra faixa. */
  busy: boolean;
  writing: string[];
  onSend: () => void;
  onWrite: (pieceId: string) => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
}) {
  const headingId = `fn-etapa-${group.etapa}`;
  return (
    <section
      className="relative isolate flex flex-col gap-3.5 w-[calc(100%_-_var(--fn-step)_*_2_*_var(--fn-d))] mx-auto pt-[22px] px-[calc(var(--fn-d)_+_20px)] pb-[calc(var(--fn-d)_+_14px)] max-[901px]:px-[calc(var(--fn-d)_+_12px)] max-[561px]:px-3 before:content-[''] before:absolute before:inset-0 before:-z-1 before:rounded-t-[6px] before:bg-[color-mix(in_srgb,var(--accent)_calc(6%_+_var(--fn-step)_*_7%),var(--surface))] before:[clip-path:polygon(0_0,100%_0,calc(100%_-_var(--fn-d))_100%,var(--fn-d)_100%)]"
      data-stage={group.etapa}
      style={{ ['--fn-step' as string]: index }}
      aria-labelledby={headingId}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <span className={EYEBROW}>
            Etapa {index + 1} · {group.faixa}
          </span>
          <h3 id={headingId} className="my-0.5 font-display text-[1.375rem] font-semibold leading-[1.15]">{group.label}</h3>
          <p className={HINT}>{group.hint}</p>
        </div>
        {pecasPorEnviar.podeEnviar && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={onSend} aria-describedby={headingId}>
            {sending ? 'Enviando…' : pecasPorEnviar.rotulo}
          </button>
        )}
      </header>

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-5 gap-y-2.5 text-[0.875rem]">
        <div>
          <dt className={DT}>Objetivo</dt>
          <dd className={DD}>{group.objetivo}</dd>
        </div>
        <div>
          <dt className={DT}>Mensagem</dt>
          <dd className={DD}>{group.mensagem}</dd>
        </div>
        <div>
          <dt className={DT}>Como medir</dt>
          <dd className={DD}>{group.metrica}</dd>
        </div>
      </dl>

      <p className="text-muted font-mono text-[0.75rem] tracking-[0.04em]">{group.pecas.length === 0 ? 'Nenhuma peça nesta etapa.' : countsLine(group.counts)}</p>

      {group.pecas.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-3 m-0 p-0 list-none" aria-label={`Peças da etapa ${group.label}`}>
          {group.pecas.map((piece) => (
            <PieceCard key={piece.id} piece={piece} estado={estado} duracaoDias={duracaoDias} stage={group.info} writing={writing.includes(piece.id)} onWrite={() => onWrite(piece.id)} onSave={onSave} />
          ))}
        </ul>
      )}
    </section>
  );
}
