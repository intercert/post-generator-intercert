'use client';

import { PN_CARD, PN_LINK, PN_NOTE } from '@/styles/painel';
import { formatWhen } from '../../format';
import ItemActions from '../ItemActions';
import ReplyBox from '../ReplyBox';
import type { CommentCardProps } from './types';

/** Um comentário, o post dele e as respostas que já existem. */
export default function CommentCard({ comment, onChanged }: CommentCardProps) {
  const { post } = comment;
  return (
    <article className={`${PN_CARD} gap-3!`}>
      <div className="flex items-start gap-3">
        {post.imagem && (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura da própria Meta, com endereço que expira
          <img src={post.imagem} alt="" className="size-14 flex-none rounded-lg object-cover" referrerPolicy="no-referrer" />
        )}
        <div className="min-w-0">
          <p className={`${PN_NOTE} line-clamp-2`}>{post.legenda || 'Post sem legenda'}</p>
          {post.link && (
            <a href={post.link} target="_blank" rel="noreferrer" className={PN_LINK}>
              Ver no Instagram
            </a>
          )}
        </div>
      </div>
      <div>
        <p className={PN_NOTE}>
          <strong>@{comment.autor || 'sem nome'}</strong> · {formatWhen(comment.quando)}
        </p>
        <p className="whitespace-pre-wrap break-words">{comment.texto}</p>
      </div>
      {comment.respostas.length > 0 && (
        <ul className="flex flex-col gap-2 border-l-2 border-line pl-3">
          {comment.respostas.map((r) => (
            <li key={r.id}>
              <p className={PN_NOTE}>
                <strong>{r.nossa ? 'Você' : `@${r.autor}`}</strong> · {formatWhen(r.quando)}
              </p>
              <p className="whitespace-pre-wrap break-words">{r.texto}</p>
            </li>
          ))}
        </ul>
      )}
      <ReplyBox kind="comentario" id={comment.id} autor={comment.autor} texto={comment.texto} contexto={post.legenda ? [`Legenda do post: ${post.legenda}`] : []} onSent={onChanged} />
      <ItemActions kind="comentario" autor={comment.autor} texto={comment.texto} jaELead={comment.jaELead} situacao={comment.situacao} chave={comment.id} onChanged={onChanged} />
    </article>
  );
}
