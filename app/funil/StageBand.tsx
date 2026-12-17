'use client';

import type { FunnelPieceEdit, FunnelState } from '@/lib/agents/funnel-types';
import { countsLine, type SendBatch, type StageGroup } from '@/lib/agents/funnel-view';
import PieceCard from './PieceCard';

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
    <section className="fn-band" data-stage={group.etapa} style={{ ['--fn-step' as string]: index }} aria-labelledby={headingId}>
      <header className="fn-band-head">
        <div>
          <span className="pn-eyebrow">
            Etapa {index + 1} · {group.faixa}
          </span>
          <h3 id={headingId}>{group.label}</h3>
          <p className="fn-hint">{group.hint}</p>
        </div>
        {pecasPorEnviar.podeEnviar && (
          <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={onSend} aria-describedby={headingId}>
            {sending ? 'Enviando…' : pecasPorEnviar.rotulo}
          </button>
        )}
      </header>

      <dl className="fn-band-facts">
        <div>
          <dt>Objetivo</dt>
          <dd>{group.objetivo}</dd>
        </div>
        <div>
          <dt>Mensagem</dt>
          <dd>{group.mensagem}</dd>
        </div>
        <div>
          <dt>Como medir</dt>
          <dd>{group.metrica}</dd>
        </div>
      </dl>

      <p className="fn-band-count">{group.pecas.length === 0 ? 'Nenhuma peça nesta etapa.' : countsLine(group.counts)}</p>

      {group.pecas.length > 0 && (
        <ul className="fn-pieces" aria-label={`Peças da etapa ${group.label}`}>
          {group.pecas.map((piece) => (
            <PieceCard key={piece.id} piece={piece} estado={estado} duracaoDias={duracaoDias} stage={group.info} writing={writing.includes(piece.id)} onWrite={() => onWrite(piece.id)} onSave={onSave} />
          ))}
        </ul>
      )}
    </section>
  );
}
