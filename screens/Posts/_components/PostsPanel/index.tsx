'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useEffect, useMemo, useState } from 'react';
import { EMPTY_NOTE, PAGE } from '@/styles/conta';
import { cn } from '@/lib/utils';
import { filterAndSort, POST_SORT_LABELS, publishedCards, type PostFilter, type PostSort } from '@/lib/publishing/media-view';
import PostCardButton from '../PostCardButton';
import PostDrawer from '../PostDrawer';
import type { PostsPanelProps } from './types';

const FILTERS: { id: PostFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'reel', label: 'Reel' },
  { id: 'feed', label: 'Feed' },
  { id: 'carrossel', label: 'Carrossel' },
  { id: 'painel', label: 'Pelo painel' }
];

/**
 * A parte visual da tela Posts, no desenho: frase, filtros por tipo e origem, ordenação, grade e gaveta de detalhe.
 * Recebe a lista pronta (exemplo ou dados reais), então filtrar e ordenar nunca chamam a Meta. `top` fica no alto da
 * página (faixa de exemplo, botão de atualizar, avisos).
 */
export default function PostsPanel({
  posts,
  headline,
  top,
  initialSelectedId = null,
  demo = false
}: PostsPanelProps) {
  const [filter, setFilter] = useState<PostFilter>('todos');
  const [sort, setSort] = useState<PostSort>('alcance');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);

  const publishedCount = publishedCards(posts).length;
  const visible = useMemo(() => filterAndSort(posts, filter, sort), [posts, filter, sort]);
  const selected = visible.find((p) => p.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedId(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected]);

  return (
    <>
      <main className={cn(PAGE, selected && 'min-[1100px]:w-[calc(100%-380px)] min-[1100px]:ml-0')}>
        <PageHeader href="/posts" />
        {top}
        {headline}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="px-3.5 py-[5px] border border-line-strong rounded-full bg-transparent text-muted text-[0.8125rem] font-medium cursor-pointer transition-[background-color,color] duration-120 ease-[ease-out] hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent [@media(max-width:899px)]:min-h-11"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
                {f.id === 'todos' ? ` (${publishedCount})` : ''}
              </button>
            ))}
          </div>
          <label>
            <span className="sr-only">Ordenar por</span>
            <select
              className="px-3 py-1.5 border border-line rounded-full bg-surface text-ink text-[0.8125rem] [@media(max-width:899px)]:min-h-11 [@media(max-width:899px)]:px-4"
              value={sort} onChange={(e) => setSort(e.target.value as PostSort)}>
              {(Object.keys(POST_SORT_LABELS) as PostSort[]).map((k) => (
                <option key={k} value={k}>
                  {POST_SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {visible.length === 0 ? (
          <p className={EMPTY_NOTE}>Nenhum post com esse filtro.</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4 [@media(max-width:899px)]:grid-cols-[minmax(0,1fr)]">
            {visible.map((p) => (
              <PostCardButton key={p.id} post={p} selected={p.id === selectedId} onSelect={() => setSelectedId(p.id === selectedId ? null : p.id)} />
            ))}
          </div>
        )}
      </main>
      {selected && <PostDrawer post={selected} demo={demo} onClose={() => setSelectedId(null)} />}
    </>
  );
}
