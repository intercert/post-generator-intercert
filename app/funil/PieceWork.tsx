'use client';

import Link from 'next/link';
import { useState } from 'react';
import { VERDICT_LABELS } from '@/app/_home/review-view';
import { pieceSituation, type PieceWork as Work } from '@/lib/agents/funnel-art';
import { plainTitle, readPostDraft } from '@/lib/agents/order-output';
import { EYEBROW, btn } from '@/app/_agencia/ui';
import ArtAction from '@/app/pedidos/ArtAction';
import { verdictTone } from '@/app/pedidos/ui';
import { approveText, runPieceOrder, sendOnePiece, usePieceEntry, usePieceWork } from './piece-work-store';
import { CHIP, CHIP_TONE, DOT, FIELD_ERROR, HINT } from './ui';

/** Uma ação do dono: enquanto corre os botões travam; o erro fica no cartão. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

/** A copy escrita pelo Redator: título, legenda e hashtags, com o veredito do Revisor. */
function Copy({ work }: { work: Work }) {
  const draft = work.post ? readPostDraft(work.post.output) : null;
  if (!draft) return null;
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={EYEBROW}>Texto do post</span>
        {work.revisao && (
          <span className={`${CHIP} ${verdictTone(work.revisao.veredito)}`} title={work.revisao.parecer}>
            Revisor: {VERDICT_LABELS[work.revisao.veredito]}
          </span>
        )}
      </div>
      <h5 className="text-[0.9375rem] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{plainTitle(draft.titulo)}</h5>
      <p className="max-h-48 p-2.5 overflow-auto rounded-(--radius-control) bg-surface-high text-[0.8125rem] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]" tabIndex={0} aria-label="Legenda">
        {draft.legenda}
      </p>
      {draft.hashtags.length > 0 && <p className="text-accent-text text-[0.8125rem] [overflow-wrap:anywhere]">{draft.hashtags.join(' ')}</p>}
    </div>
  );
}

/** A situação da peça (a pílula do cartão). */
export function PieceSituationChip({ pieceId, requestId }: { pieceId: string; requestId: string | null }) {
  const entry = usePieceEntry(pieceId);
  const work = entry?.work?.requestId === requestId ? entry.work : null;
  const { tone, text } = pieceSituation(requestId !== null, work);
  return <span className={`${CHIP} ${CHIP_TONE[tone]}`}>{text}</span>;
}

/**
 * O trabalho da agência numa peça do Instagram, dentro do funil: enviar só esta, mandar escrever, ler e aprovar o texto e
 * gerar a arte (pelo mesmo ArtAction de Pedidos, com a confirmação de custo). Nada acontece sem clique do dono (AD-8).
 */
export default function PieceWork({ pieceId, requestId, canSend }: { pieceId: string; requestId: string | null; canSend: boolean }) {
  const { work, error: readError, executing, reload } = usePieceWork(pieceId, requestId);
  const action = useAction();
  const post = work?.post ?? null;

  if (!requestId) {
    if (!canSend) return null;
    return (
      <div className="flex flex-col gap-1.5">
        <button type="button" className={btn('quiet', 'sm', 'self-start')} disabled={action.busy} onClick={() => void action.run(() => sendOnePiece(pieceId))}>
          {action.busy ? 'Enviando…' : 'Enviar só esta peça'}
        </button>
        {action.error && (
          <p className={FIELD_ERROR} role="alert">
            {action.error}
          </p>
        )}
      </div>
    );
  }

  const failed = post?.estado === 'falhou';
  return (
    <div className="flex flex-col gap-2.5 min-w-0 pt-2.5 border-t border-dashed border-line-strong">
      {!work && !readError && <p className={HINT}>Lendo o andamento na agência…</p>}
      {readError && (
        <p className={FIELD_ERROR} role="alert">
          {readError}{' '}
          <button type="button" className={btn('quiet', 'sm')} onClick={reload}>
            Tentar de novo
          </button>
        </p>
      )}
      {work && !post && (
        <p className={HINT}>
          Não achei o texto desta peça. Confira em <Link className="text-accent-text underline" href="/pedidos">Pedidos</Link>.
        </p>
      )}

      {executing || post?.estado === 'em_andamento' ? (
        <p className="flex items-center text-muted text-[0.8125rem]" role="status">
          <i className={`${DOT} mr-1.5`} aria-hidden="true" />
          Escrevendo o texto…
        </p>
      ) : (
        (post?.estado === 'pendente' || failed) && (
          <>
            {failed && (
              <p className={FIELD_ERROR} role="alert">
                {post.nota ?? 'O texto não foi escrito.'}
              </p>
            )}
            <button type="button" className={btn('primary', 'sm', 'self-start')} disabled={action.busy} onClick={() => void action.run(() => runPieceOrder(requestId, failed))}>
              {failed ? 'Tentar escrever de novo' : 'Escrever o texto'}
            </button>
            <p className={HINT}>Usa a IA de texto e escreve também as outras peças enviadas no mesmo pedido.</p>
          </>
        )
      )}

      {work && <Copy work={work} />}

      {post?.estado === 'aguardando_aprovacao' && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btn('primary', 'sm')} disabled={action.busy} onClick={() => void action.run(() => approveText(pieceId, post.id))}>
            {action.busy ? 'Aprovando…' : 'Aprovar o texto'}
          </button>
          <Link className={btn('quiet', 'sm')} href="/aprovacoes">
            Editar ou recusar
          </Link>
        </div>
      )}
      {post?.estado === 'recusada' && <p className={HINT}>{post.nota ?? 'Você recusou este texto.'}</p>}

      {/* A `key` faz o Diretor de arte recomeçar se o cartão passar a mostrar outro post */}
      {post?.estado === 'aprovada' && <ArtAction key={post.id} task={post} />}

      {action.error && (
        <p className={FIELD_ERROR} role="alert">
          {action.error}
        </p>
      )}
    </div>
  );
}
