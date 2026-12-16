'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { LineChart } from '@/components/painel/charts';
import { formatCompact, formatInt } from '@/lib/format-number';
import {
  filterAndSort,
  POST_KIND_LABELS,
  POST_SORT_LABELS,
  publishedCards,
  type PostCard,
  type PostFilter,
  type PostSort
} from '@/lib/publishing/media-view';

const FILTERS: { id: PostFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'reel', label: 'Reel' },
  { id: 'feed', label: 'Feed' },
  { id: 'carrossel', label: 'Carrossel' },
  { id: 'painel', label: 'Pelo painel' }
];

const KIND_OF_VARIATION: Record<PostCard['kind'], string> = { reel: 'deste reel', carrossel: 'deste carrossel', feed: 'deste post' };

/** Um número da Meta ou "sem números": nunca zero no lugar de quem não tem dado. */
function Num({ value, format = formatInt }: { value: number | null | undefined; format?: (n: number) => string }) {
  return value === null || value === undefined ? <span className="no-data">sem números</span> : <>{format(value)}</>;
}

/** Fundo da miniatura: a imagem real quando a Meta deu o endereço (some se ele expirar), senão o degradê do tom. */
function ArtImage({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
        onError={(e) => (e.currentTarget.style.display = 'none')}
      />
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: 'linear-gradient(to top, rgba(0,0,0,.6), transparent 60%)' }} />
    </>
  );
}

const ART_STYLE = { position: 'relative', overflow: 'hidden' } as const;
const ABOVE = { position: 'relative' } as const;

function PostCardButton({ post, selected, onSelect }: { post: PostCard; selected: boolean; onSelect: () => void }) {
  const scheduled = post.status === 'agendado';
  return (
    <button type="button" className="pn-post" aria-pressed={selected} onClick={onSelect} aria-label={`${post.title}, ${POST_KIND_LABELS[post.kind]}, ${scheduled ? 'agendado' : 'publicado'}`}>
      <span className="pn-art" data-tone={post.tone} style={ART_STYLE}>
        <ArtImage url={post.thumbnailUrl} />
        <span className="pn-art-row" style={ABOVE}>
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
        <span className="pn-art-title" style={ABOVE}>
          {post.title}
        </span>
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
              <dd>
                <Num value={post.reach} format={formatCompact} />
              </dd>
            </div>
            <div>
              <dt>Interações</dt>
              <dd data-tone={selected && post.interactions !== null ? 'pop' : undefined}>
                <Num value={post.interactions} />
              </dd>
            </div>
          </>
        )}
      </dl>
    </button>
  );
}

function Stat({ label, children, tone }: { label: string; children: ReactNode; tone?: 'pop' }) {
  return (
    <div className="pn-stat">
      <dt>{label}</dt>
      <dd data-tone={tone}>{children}</dd>
    </div>
  );
}

function Drawer({ post, onClose }: { post: PostCard; onClose: () => void }) {
  const scheduled = post.status === 'agendado';
  const isReel = post.kind === 'reel';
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

      <div className="pn-art" data-tone={post.tone} style={ART_STYLE}>
        <ArtImage url={post.thumbnailUrl} />
        <p className="pn-art-date" style={ABOVE}>
          {post.date} às {post.hour}
          {post.origin === 'painel' ? ' · Pelo painel' : ''}
        </p>
        <p className="pn-art-title-lg" style={ABOVE}>
          {post.title}
        </p>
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
            <Stat label="Alcance">
              <Num value={post.reach} format={formatCompact} />
            </Stat>
            <Stat label="Visualizações">
              <Num value={post.views} format={formatCompact} />
            </Stat>
            <Stat label="Curtidas">
              <Num value={post.likes} />
            </Stat>
            <Stat label="Salvamentos" tone={post.saves === null ? undefined : 'pop'}>
              <Num value={post.saves} />
            </Stat>
            {post.comments !== undefined && (
              <Stat label="Comentários">
                <Num value={post.comments} />
              </Stat>
            )}
            {post.shares !== undefined && (
              <Stat label="Compartilhamentos">
                <Num value={post.shares} />
              </Stat>
            )}
            {post.profileVisits !== undefined && (
              <Stat label="Visitas ao perfil">
                <Num value={post.profileVisits} />
              </Stat>
            )}
            {post.follows !== undefined && (
              <Stat label="Seguidores ganhos">
                <Num value={post.follows} />
              </Stat>
            )}
            {(isReel || post.watchTime) && (
              <Stat label="Tempo médio">{post.watchTime ?? <span className="no-data">sem números</span>}</Stat>
            )}
            {(isReel || post.skipRate !== null) && (
              <Stat label="Retenção">
                {post.skipRate === null ? (
                  <span className="no-data">sem números</span>
                ) : (
                  <small>
                    pulam no início <b>{post.skipRate}%</b>
                  </small>
                )}
              </Stat>
            )}
          </dl>

          <div className="pn-stat pn-drawer-chart">
            <div className="pn-card-head">
              <span className="pn-eyebrow" style={{ textTransform: 'none', letterSpacing: 0, fontFamily: 'var(--ff-body)', color: 'var(--ink)' }}>
                Como os números evoluíram
              </span>
              <span className="pn-eyebrow">{post.evolutionLabel}</span>
            </div>
            {post.evolution.length >= 2 ? (
              <LineChart id={`ev-${post.id}`} series={post.evolution} labels={[]} compact ariaLabel={`Alcance de ${post.title} a cada coleta`} />
            ) : (
              <p className="no-data">O gráfico aparece a partir da segunda coleta.</p>
            )}
          </div>

          {post.collectedAt && <p className="no-data">Números coletados em {post.collectedAt}.</p>}
          {post.note && <p className="no-data">{post.note}</p>}

          <div className="pn-drawer-foot">
            {post.permalink && (
              <a className="btn btn-quiet" href={post.permalink} target="_blank" rel="noreferrer">
                Abrir no Instagram
              </a>
            )}
            <Link className="btn btn-primary" href="/">
              Criar variação {KIND_OF_VARIATION[post.kind]}
            </Link>
          </div>
        </>
      )}
    </aside>
  );
}

/**
 * A parte visual da tela Posts, no desenho: frase, filtros por tipo e origem, ordenação, grade e gaveta de detalhe.
 * Recebe a lista pronta (exemplo ou dados reais), então filtrar e ordenar nunca chamam a Meta. `top` fica no alto da
 * página (faixa de exemplo, botão de atualizar, avisos).
 */
export default function PostsPanel({
  posts,
  headline,
  top,
  initialSelectedId = null
}: {
  posts: readonly PostCard[];
  headline: ReactNode;
  top?: ReactNode;
  initialSelectedId?: string | null;
}) {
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
      <main className={`pn-page${selected ? ' pn-with-drawer' : ''}`}>
        {top}
        {headline}

        <div className="pn-filters">
          <div className="pn-pills" role="group" aria-label="Filtrar por tipo">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className="pn-pill" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
                {f.id === 'todos' ? ` (${publishedCount})` : ''}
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

        {visible.length === 0 ? (
          <p className="pn-empty-note">Nenhum post com esse filtro.</p>
        ) : (
          <div className="pn-post-grid">
            {visible.map((p) => (
              <PostCardButton key={p.id} post={p} selected={p.id === selectedId} onSelect={() => setSelectedId(p.id === selectedId ? null : p.id)} />
            ))}
          </div>
        )}
      </main>
      {selected && <Drawer post={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}
