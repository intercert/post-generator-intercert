'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { LineChart } from '@/components/painel/charts';
import { DemoNote, Hot, Sentence } from '@/components/painel/ui';
import { formatCompact, formatInt } from '@/lib/format-number';
import {
  filterAndSortPosts,
  MOCK_POSTS,
  POST_KIND_LABELS,
  POST_SORT_LABELS,
  publishedPosts,
  reachShare,
  type MockPost,
  type PostFilter,
  type PostSort
} from '@/lib/mock/painel';

const FILTERS: { id: PostFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'reel', label: 'Reel' },
  { id: 'feed', label: 'Feed' },
  { id: 'carrossel', label: 'Carrossel' },
  { id: 'painel', label: 'Pelo painel' }
];

const KIND_OF_VARIATION: Record<MockPost['kind'], string> = { reel: 'deste reel', carrossel: 'deste carrossel', feed: 'deste post' };

function PostCard({ post, selected, onSelect }: { post: MockPost; selected: boolean; onSelect: () => void }) {
  const scheduled = post.status === 'agendado';
  return (
    <button type="button" className="pn-post" aria-pressed={selected} onClick={onSelect} aria-label={`${post.title}, ${POST_KIND_LABELS[post.kind]}, ${scheduled ? 'agendado' : 'publicado'}`}>
      <span className="pn-art" data-tone={post.tone}>
        <span className="pn-art-row">
          <span className="pn-chip" data-kind="tipo">
            {POST_KIND_LABELS[post.kind]}
          </span>
          {scheduled ? (
            <span className="pn-chip" data-kind="agendado">
              Agendado
            </span>
          ) : (
            post.origin === 'painel' && (
              <span className="pn-chip" data-kind="origem">
                Pelo painel
              </span>
            )
          )}
        </span>
        <span className="pn-art-title">{post.title}</span>
      </span>
      <dl className="pn-post-metrics">
        {scheduled ? (
          <div>
            <dt>Publicação</dt>
            <dd data-tone="sched">
              {post.date.slice(0, 5)} · {post.hour}
            </dd>
          </div>
        ) : (
          <>
            <div>
              <dt>Alcance</dt>
              <dd>{formatCompact(post.reach)}</dd>
            </div>
            <div>
              <dt>Interações</dt>
              <dd data-tone={selected ? 'pop' : undefined}>{formatInt(post.interactions)}</dd>
            </div>
          </>
        )}
      </dl>
    </button>
  );
}

function Drawer({ post, onClose }: { post: MockPost; onClose: () => void }) {
  const scheduled = post.status === 'agendado';
  return (
    <aside className="pn-drawer" aria-label={`Detalhe: ${post.title}`}>
      <div className="pn-drawer-head">
        <span className="pn-chip" data-kind="tipo" style={{ background: 'var(--surface-high)', color: 'var(--ink)' }}>
          {POST_KIND_LABELS[post.kind]}
        </span>
        <span className="pn-chip" data-kind={scheduled ? 'agendado' : 'publicado'}>
          {scheduled ? 'Agendado' : 'Publicado'}
        </span>
        <button type="button" className="pn-drawer-close" onClick={onClose} aria-label="Fechar o detalhe">
          ×
        </button>
      </div>

      <div className="pn-art" data-tone={post.tone}>
        <p className="pn-art-date">
          {post.date} às {post.hour}
          {post.origin === 'painel' ? ' · Pelo painel' : ''}
        </p>
        <p className="pn-art-title-lg">{post.title}</p>
      </div>

      {scheduled ? (
        <>
          <p className="pn-empty-note">Ainda não há números: o post sai em {post.date} às {post.hour}.</p>
          <div className="pn-drawer-foot">
            <Link className="btn btn-primary" href="/calendario">
              Abrir no Calendário
            </Link>
          </div>
        </>
      ) : (
        <>
          <dl className="pn-stats">
            <div className="pn-stat">
              <dt>Alcance</dt>
              <dd>{formatCompact(post.reach)}</dd>
            </div>
            <div className="pn-stat">
              <dt>Visualizações</dt>
              <dd>{formatCompact(post.views)}</dd>
            </div>
            <div className="pn-stat">
              <dt>Curtidas</dt>
              <dd>{formatInt(post.likes)}</dd>
            </div>
            <div className="pn-stat">
              <dt>Salvamentos</dt>
              <dd data-tone="pop">{formatInt(post.saves)}</dd>
            </div>
            {post.watchTime && (
              <div className="pn-stat">
                <dt>Tempo médio</dt>
                <dd>{post.watchTime}</dd>
              </div>
            )}
            {post.skipRate !== null && (
              <div className="pn-stat">
                <dt>Retenção</dt>
                <dd>
                  <small>
                    pulam no início <b>{post.skipRate}%</b>
                  </small>
                </dd>
              </div>
            )}
          </dl>
          <div className="pn-stat pn-drawer-chart">
            <div className="pn-card-head">
              <span className="pn-eyebrow" style={{ textTransform: 'none', letterSpacing: 0, fontFamily: 'var(--ff-body)', color: 'var(--ink)' }}>
                Como os números evoluíram
              </span>
              <span className="pn-eyebrow">7 dias</span>
            </div>
            <LineChart id={`ev-${post.id}`} series={post.evolution} labels={[]} compact ariaLabel={`Alcance de ${post.title} nos 7 primeiros dias`} />
          </div>
          <div className="pn-drawer-foot">
            <Link className="btn btn-primary" href="/">
              Criar variação {KIND_OF_VARIATION[post.kind]}
            </Link>
          </div>
        </>
      )}
    </aside>
  );
}

/** Todos os posts da conta, no desenho: frase, filtros por tipo, grade e gaveta de detalhe. Dados de exemplo. */
export default function DemoPosts() {
  const [filter, setFilter] = useState<PostFilter>('todos');
  const [sort, setSort] = useState<PostSort>('alcance');
  const [selectedId, setSelectedId] = useState<string | null>('p1');

  const published = publishedPosts(MOCK_POSTS);
  const posts = useMemo(() => filterAndSortPosts(MOCK_POSTS, filter, sort), [filter, sort]);
  const selected = posts.find((p) => p.id === selectedId) ?? null;
  const reelShare = reachShare('reel');

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedId(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected]);

  return (
    <>
      <main className={`pn-page${selected ? ' pn-with-drawer' : ''}`}>
        <DemoNote />
        <Sentence>
          Foram <Hot>{published.length} publicações</Hot> nos últimos 30 dias, com os <span className="pn-pop">Reels</span> puxando {reelShare}% do alcance.
        </Sentence>

        <div className="pn-filters">
          <div className="pn-pills" role="group" aria-label="Filtrar por tipo">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className="pn-pill" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
                {f.id === 'todos' ? ` (${published.length})` : ''}
              </button>
            ))}
          </div>
          <label>
            <span className="sr-only">Ordenar por</span>
            <select className="pn-select" value={sort} onChange={(e) => setSort(e.target.value as PostSort)}>
              {(Object.keys(POST_SORT_LABELS) as PostSort[]).map((k) => (
                <option key={k} value={k}>
                  {POST_SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {posts.length === 0 ? (
          <p className="pn-empty-note">Nenhum post com esse filtro.</p>
        ) : (
          <div className="pn-post-grid">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} selected={p.id === selectedId} onSelect={() => setSelectedId(p.id === selectedId ? null : p.id)} />
            ))}
          </div>
        )}
      </main>
      {selected && <Drawer post={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}
