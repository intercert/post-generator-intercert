'use client';

import { formatCompact } from '@/lib/format-number';
import { cn } from '@/lib/utils';
import { POST_KIND_LABELS } from '@/lib/publishing/media-view';
import { ART, STAT_DT, TONE } from '../../posts-ui';
import ArtImage from '../ArtImage';
import Chip from '../Chip';
import Num from '../Num';
import type { PostCardButtonProps } from './types';

const ART_CARD = 'min-h-0 aspect-[16/11] [@media(max-width:899px)]:aspect-[2/1]';

export default function PostCardButton({ post, selected, onSelect }: PostCardButtonProps) {
  const scheduled = post.status === 'agendado';
  return (
    <button
      type="button"
      className="flex flex-col gap-3 p-3.5 border border-line rounded-(--radius-card) bg-surface text-left cursor-pointer transition-[border-color] duration-120 ease-[ease-out] hover:border-line-strong aria-pressed:border-accent aria-pressed:shadow-[0_0_0_1px_var(--accent)]"
      aria-pressed={selected}
      onClick={onSelect}
      aria-label={`${post.title}, ${POST_KIND_LABELS[post.kind]}, ${scheduled ? 'agendado' : 'publicado'}`}
    >
      <span className={cn(ART, ART_CARD)} data-tone={post.tone}>
        <ArtImage url={post.thumbnailUrl} />
        <span className="relative flex items-center justify-between gap-2">
          <Chip kind="tipo">{POST_KIND_LABELS[post.kind]}</Chip>
          {scheduled ? <Chip kind="agendado">Agendado</Chip> : post.origin === 'painel' && <Chip kind="origem">Pelo painel</Chip>}
        </span>
        <span className="relative text-[0.9375rem] font-semibold tracking-[-0.01em] leading-[1.25]">{post.title}</span>
      </span>
      <dl className="flex justify-between gap-2 px-0.5 pb-0.5">
        {scheduled ? (
          <div className="grid gap-0.5 last:text-right">
            <dt className={STAT_DT}>Publicação</dt>
            <dd className={cn('font-mono text-[0.875rem] font-medium', TONE)} data-tone="sched">
              {post.date.slice(0, 5)} · {post.hour}
            </dd>
          </div>
        ) : (
          <>
            <div className="grid gap-0.5 last:text-right">
              <dt className={STAT_DT}>Alcance</dt>
              <dd className={cn('font-mono text-[0.875rem] font-medium', TONE)}>
                <Num value={post.reach} format={formatCompact} />
              </dd>
            </div>
            <div className="grid gap-0.5 last:text-right">
              <dt className={STAT_DT}>Interações</dt>
              <dd className={cn('font-mono text-[0.875rem] font-medium', TONE)} data-tone={selected && post.interactions !== null ? 'pop' : undefined}>
                <Num value={post.interactions} />
              </dd>
            </div>
          </>
        )}
      </dl>
    </button>
  );
}
