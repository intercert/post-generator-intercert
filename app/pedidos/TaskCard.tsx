import Link from 'next/link';
import { KIND_LABELS, VERDICT_HEADLINES, VERDICT_LABELS, countsLine, orderPoints } from '@/app/_home/review-view';
import { agentInfo, isAgentId } from '@/lib/agents/roster';
import { BRIEFING_FORMAT_LABEL } from '@/lib/agents/order-types';
import { createPostHref, plainTitle, readPostDraft, readReviewOutput } from '@/lib/agents/order-output';
import { TASK_STATE_LABEL, type TaskView } from '@/lib/agents/task-types';
import ArtAction from './ArtAction';

const MAX_POINTS = 5;

/** O rascunho do Redator: título, legenda e hashtags, mais o caminho para gerar a arte no Criar post. */
function PostDraftBlock({ task, objetivo }: { task: TaskView; objetivo: string }) {
  const draft = readPostDraft(task.output);
  if (!draft) return null;
  return (
    <div className="pd-draft">
      <p className="pd-draft-meta">
        {BRIEFING_FORMAT_LABEL[draft.formato]} · tema: {draft.tema || '—'}
      </p>
      {draft.eyebrow && <p className="pd-draft-eyebrow">{draft.eyebrow}</p>}
      <h4>{plainTitle(draft.titulo)}</h4>
      {draft.subtitulo && <p className="pd-draft-sub">{draft.subtitulo}</p>}
      {draft.itens.length > 0 && (
        <ul className="pd-draft-items">
          {draft.itens.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      <p className="pd-draft-caption">{draft.legenda}</p>
      {draft.hashtags.length > 0 && <p className="pd-draft-tags">{draft.hashtags.join(' ')}</p>}
      <p className="pd-hint">A arte é feita pelo Diretor de arte, pela identidade visual da empresa, depois que você aprova o texto. Se preferir, crie-a você mesmo no Criar post.</p>
      <div className="pd-actions">
        <Link className="btn btn-primary btn-small" href={createPostHref(draft, objetivo)}>
          Abrir no Criar post
        </Link>
      </div>
    </div>
  );
}

/** O parecer do Revisor de marca: veredito, resumo e os pontos mais graves. */
function ReviewBlock({ task }: { task: TaskView }) {
  const out = readReviewOutput(task.output);
  if (!out) return null;
  const { review } = out;
  const points = orderPoints(review.pontos);
  const shown = points.slice(0, MAX_POINTS);
  return (
    <div className="pd-review">
      <p className="pd-review-head">
        <span className="pd-chip" data-verdict={review.veredito}>
          {VERDICT_LABELS[review.veredito]}
        </span>
        <strong>{VERDICT_HEADLINES[review.veredito]}</strong>
      </p>
      {review.parecer && <p>{review.parecer}</p>}
      {points.length > 0 && <p className="pd-hint">{countsLine(points)}</p>}
      {shown.length > 0 && (
        <ul className="pd-points">
          {shown.map((p, i) => (
            <li key={`${p.tipo}-${i}`} data-gravidade={p.gravidade}>
              <strong>{KIND_LABELS[p.tipo]}</strong>
              {p.trecho && <q>{p.trecho}</q>}
              <span>{p.motivo}</span>
              {p.sugestao && <em>Sugestão: {p.sugestao}</em>}
            </li>
          ))}
        </ul>
      )}
      {points.length > shown.length && <p className="pd-hint">E mais {points.length - shown.length} {points.length - shown.length === 1 ? 'ponto' : 'pontos'}.</p>}
    </div>
  );
}

/** Uma tarefa do pedido, com quem a faz, o estado e o que entregou. A decisão (aprovar ou recusar) fica em Aprovações. */
export default function TaskCard({ task, objetivo }: { task: TaskView; objetivo: string }) {
  const agent = isAgentId(task.agent) ? agentInfo(task.agent) : null;
  return (
    <li className="pd-task" data-estado={task.estado}>
      <header>
        <div>
          <span className="pn-eyebrow">{agent ? `${agent.nome} · ${agent.papel}` : task.agent}</span>
          <h3>{task.titulo}</h3>
        </div>
        <span className="pd-chip" data-estado={task.estado}>
          {task.estado === 'em_andamento' && <i className="pd-dot" aria-hidden="true" />}
          {TASK_STATE_LABEL[task.estado]}
        </span>
      </header>

      {task.kind === 'post' && <PostDraftBlock task={task} objetivo={objetivo} />}
      {task.kind === 'revisao' && <ReviewBlock task={task} />}
      <ArtAction task={task} />

      {task.nota && (
        <p className="pd-note" data-estado={task.estado} role={task.estado === 'falhou' ? 'alert' : undefined}>
          {task.nota}
        </p>
      )}
      {task.estado === 'pendente' && <p className="pd-hint">Na fila: ainda não começou.</p>}
      {task.estado === 'aguardando_aprovacao' && (
        <div className="pd-actions">
          <Link className="btn btn-quiet btn-small" href="/aprovacoes">
            Ver em Aprovações
          </Link>
        </div>
      )}
    </li>
  );
}
