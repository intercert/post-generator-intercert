import Link from 'next/link';
import { KIND_LABELS, VERDICT_HEADLINES, VERDICT_LABELS, countsLine, orderPoints } from '@/lib/review-view';
import { slideLabel } from '@/lib/agents/carousel';
import { agentInfo, isAgentId } from '@/lib/agents/roster';
import { BRIEFING_FORMAT_LABEL } from '@/lib/agents/order-types';
import { createPostHref, plainTitle, readPostDraft, readReviewOutput } from '@/lib/agents/order-output';
import { TASK_STATE_LABEL } from '@/lib/agents/task-types';
import { EYEBROW, btn } from '@/styles/agencia';
import ArtAction from '@/components/ui/ArtAction';
import { ACTIONS, CHIP, DOT, HINT, NOTE, NOTE_FAILED, taskTone, verdictTone } from '@/styles/pedidos';
import type { PostDraftBlockProps, ReviewBlockProps, TaskCardProps } from './types';

const MAX_POINTS = 5;

/** O rascunho do Redator: título, legenda e hashtags, mais o caminho para gerar a arte no Criar post. */
function PostDraftBlock({ task, objetivo }: PostDraftBlockProps) {
  const draft = readPostDraft(task.output);
  if (!draft) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase">
        {BRIEFING_FORMAT_LABEL[draft.formato]} · tema: {draft.tema || '—'}
      </p>
      {draft.eyebrow && <p className="text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase">{draft.eyebrow}</p>}
      <h4 className="font-display text-[1.125rem] font-semibold leading-[1.25]">{plainTitle(draft.titulo)}</h4>
      {draft.subtitulo && <p className="text-[0.9375rem]">{draft.subtitulo}</p>}
      {draft.itens.length > 0 && (
        <ul className="m-0 pl-5 text-[0.875rem]">
          {draft.itens.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      <p className="p-3 border-l-[3px] border-l-accent bg-surface text-[0.875rem] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]">{draft.legenda}</p>
      {draft.slides && (
        <ol className="flex flex-col gap-1.5 m-0 p-0 list-none" aria-label="Texto dos slides">
          {draft.slides.map((s, i) => (
            <li key={i} className="px-3 py-2 border border-line rounded-(--radius-control) bg-surface text-[0.875rem] [overflow-wrap:anywhere]">
              <span className="block text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase">{slideLabel(i + 1, draft.slides!.length)}</span>
              <strong>{plainTitle(s.titulo)}</strong>
              {s.texto && <span className="block">{s.texto}</span>}
            </li>
          ))}
        </ol>
      )}
      {draft.hashtags.length > 0 && <p className="text-accent-text text-[0.8125rem] [overflow-wrap:anywhere]">{draft.hashtags.join(' ')}</p>}
      {draft.slides ? (
        <p className={HINT}>O Diretor de arte faz uma arte para cada slide, depois que você aprova o texto.</p>
      ) : (
        <>
          <p className={HINT}>
            {task.estado === 'aprovada'
              ? 'Gere a arte abaixo com este texto. O Criar post é outro caminho: ele leva só o tema e escreve um texto novo.'
              : 'A arte é feita pelo Diretor de arte, pela identidade visual da empresa, depois que você aprova o texto. O Criar post é outro caminho: ele leva só o tema e escreve um texto novo.'}
          </p>
          <div className={ACTIONS}>
            <Link className={btn('quiet', 'sm')} href={createPostHref(draft, objetivo)}>
              Abrir no Criar post
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/** O parecer do Revisor de marca: veredito, resumo e os pontos mais graves. */
function ReviewBlock({ task }: ReviewBlockProps) {
  const out = readReviewOutput(task.output);
  if (!out) return null;
  const { review } = out;
  const points = orderPoints(review.pontos);
  const shown = points.slice(0, MAX_POINTS);
  return (
    <div className="flex flex-col gap-2 text-[0.875rem]">
      <p className="flex flex-wrap items-center gap-2">
        <span className={`${CHIP} ${verdictTone(review.veredito)}`}>
          {VERDICT_LABELS[review.veredito]}
        </span>
        <strong>{VERDICT_HEADLINES[review.veredito]}</strong>
      </p>
      {review.parecer && <p>{review.parecer}</p>}
      {points.length > 0 && <p className={HINT}>{countsLine(points)}</p>}
      {shown.length > 0 && (
        <ul className="flex flex-col gap-2 m-0 p-0 list-none">
          {shown.map((p, i) => (
            <li
              key={`${p.tipo}-${i}`}
              className="flex flex-col gap-0.5 px-3 py-2 border-l-[3px] border-l-line-strong bg-surface data-[gravidade=grave]:border-l-danger data-[gravidade=atencao]:border-l-warn"
              data-gravidade={p.gravidade}
            >
              <strong>{KIND_LABELS[p.tipo]}</strong>
              {p.trecho && <q className="text-muted italic [overflow-wrap:anywhere]">{p.trecho}</q>}
              <span>{p.motivo}</span>
              {p.sugestao && <em className="text-accent-text not-italic">Sugestão: {p.sugestao}</em>}
            </li>
          ))}
        </ul>
      )}
      {points.length > shown.length && <p className={HINT}>E mais {points.length - shown.length} {points.length - shown.length === 1 ? 'ponto' : 'pontos'}.</p>}
    </div>
  );
}

/** Uma tarefa do pedido, com quem a faz, o estado e o que entregou. A decisão (aprovar ou recusar) fica em Aprovações. */
export default function TaskCard({ task, objetivo }: TaskCardProps) {
  const agent = isAgentId(task.agent) ? agentInfo(task.agent) : null;
  return (
    <li className="flex flex-col gap-3 p-4 border border-line rounded-(--radius-control) bg-surface-high" data-estado={task.estado}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <span className={EYEBROW}>{agent ? `${agent.nome} · ${agent.papel}` : task.agent}</span>
          <h3 className="mt-0.5 text-[0.9375rem] font-semibold [overflow-wrap:anywhere]">{task.titulo}</h3>
        </div>
        <span className={`${CHIP} ${taskTone(task.estado)}`}>
          {task.estado === 'em_andamento' && <i className={DOT} aria-hidden="true" />}
          {TASK_STATE_LABEL[task.estado]}
        </span>
      </header>

      {task.kind === 'post' && <PostDraftBlock task={task} objetivo={objetivo} />}
      {task.kind === 'revisao' && <ReviewBlock task={task} />}
      <ArtAction task={task} />

      {task.nota && (
        <p className={task.estado === 'falhou' ? NOTE_FAILED : NOTE} role={task.estado === 'falhou' ? 'alert' : undefined}>
          {task.nota}
        </p>
      )}
      {task.estado === 'pendente' && <p className={HINT}>Na fila: ainda não começou.</p>}
      {task.estado === 'aguardando_aprovacao' && (
        <div className={ACTIONS}>
          <Link className={btn('quiet', 'sm')} href="/aprovacoes">
            Ver em Aprovações
          </Link>
        </div>
      )}
    </li>
  );
}
