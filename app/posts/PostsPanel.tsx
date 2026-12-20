'use client';

import PageHeader from '@/components/PageHeader';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CARD_HEAD, EMPTY_NOTE, NO_DATA, PAGE, PN_EYEBROW, btn } from '@/app/_conta/estilos';
import { LineChart } from '@/components/painel/charts';
import { formatCompact, formatInt } from '@/lib/format-number';
import { cn } from '@/lib/utils';
import {
  filterAndSort,
  POST_KIND_LABELS,
  POST_SORT_LABELS,
  publishedCards,
  type PostCard,
  type PostFilter,
  type PostSort
} from '@/lib/publishing/media-view';
import { followUpOrderHref, variationHref } from '@/lib/publishing/next-post';

const FILTERS: { id: PostFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'reel', label: 'Reel' },
  { id: 'feed', label: 'Feed' },
  { id: 'carrossel', label: 'Carrossel' },
  { id: 'painel', label: 'Pelo painel' }
];

// Miniatura do post: o degradê muda com o tom (data-tone de 1 a 6).
const ART =
  'relative flex flex-col justify-between gap-3 overflow-hidden p-3 rounded-2xl text-white bg-(image:--art-1) data-[tone=2]:bg-(image:--art-2) data-[tone=3]:bg-(image:--art-3) data-[tone=4]:bg-(image:--art-4) data-[tone=5]:bg-(image:--art-5) data-[tone=6]:bg-(image:--art-6)';
const ART_CARD = 'min-h-0 aspect-[16/11] [@media(max-width:899px)]:aspect-[2/1]';
const ART_DRAWER = 'min-h-38';

// Etiquetas sobre a miniatura e no alto da gaveta.
const CHIP = 'inline-flex items-center gap-1 px-2.5 py-[3px] rounded-full font-mono text-[0.75rem] font-medium tracking-[0.04em] whitespace-nowrap';
const CHIP_KIND = {
  tipo: 'bg-[#0a0a0b] text-[#f4f4f6] uppercase',
  agendado: 'bg-sched text-(color:--on-sched) font-sans tracking-[0]',
  origem: 'bg-[rgba(10,10,11,0.72)] text-[#f4f4f6] font-sans tracking-[0] backdrop-blur-[8px]',
  publicado: 'bg-pop text-on-pop font-sans tracking-[0]'
} as const;

// Rótulo e valor dos números (cartão da grade e quadro da gaveta).
const STAT_DT = 'text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase';
const TONE = 'data-[tone=pop]:text-pop-text data-[tone=sched]:text-sched-text';

function Chip({ kind, className, children }: { kind: keyof typeof CHIP_KIND; className?: string; children: ReactNode }) {
  return (
    <span className={cn(CHIP, CHIP_KIND[kind], className)} data-kind={kind}>
      {children}
    </span>
  );
}

const KIND_OF_VARIATION: Record<PostCard['kind'], string> = { reel: 'deste reel', carrossel: 'deste carrossel', feed: 'deste post' };

/** Um número da Meta ou "sem números": nunca zero no lugar de quem não tem dado. */
function Num({ value, format = formatInt }: { value: number | null | undefined; format?: (n: number) => string }) {
  return value === null || value === undefined ? <span className={NO_DATA}>sem números</span> : <>{format(value)}</>;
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
        className="absolute inset-0 h-full w-full rounded-[inherit] object-cover"
        onError={(e) => (e.currentTarget.style.display = 'none')}
      />
      <span aria-hidden="true" className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(to_top,rgba(0,0,0,.6),transparent_60%)]" />
    </>
  );
}


function PostCardButton({ post, selected, onSelect }: { post: PostCard; selected: boolean; onSelect: () => void }) {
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

function Stat({ label, children, tone }: { label: string; children: ReactNode; tone?: 'pop' }) {
  return (
    <div className="grid gap-1.5 px-3.5 py-3 border border-line rounded-[14px] bg-surface">
      <dt className={STAT_DT}>{label}</dt>
      <dd className="font-mono text-[1.375rem] font-medium tracking-[-0.02em] data-[tone=pop]:text-pop-text" data-tone={tone}>
        {children}
      </dd>
    </div>
  );
}

function Drawer({ post, demo, onClose }: { post: PostCard; demo: boolean; onClose: () => void }) {
  const scheduled = post.status === 'agendado';
  const isReel = post.kind === 'reel';
  const result = { kind: post.kind, date: post.date, legenda: post.legenda ?? post.title };
  return (
    // Gaveta fixa na direita (embaixo da tela abaixo de 1100px); no celular a barra de navegação fica por cima, então o fim ganha folga.
    <aside
      data-drawer
      className="fixed top-0 right-0 bottom-0 z-[35] flex flex-col gap-4 w-[min(380px,100vw)] p-6 pb-[calc(24px+var(--nav-clearance)+env(safe-area-inset-bottom))] overflow-y-auto border-l border-line bg-surface shadow-(--shadow-float) animate-[pn-drawer-in_260ms_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none [@media(max-width:1099px)]:top-auto [@media(max-width:1099px)]:w-screen [@media(max-width:1099px)]:max-h-[82vh] [@media(max-width:1099px)]:border-t [@media(max-width:1099px)]:border-l-0 [@media(max-width:1099px)]:rounded-t-(--radius-card)"
      aria-label={`Detalhe: ${post.title}`}
    >
      <div className="flex items-center gap-2">
        <Chip kind="tipo" className="bg-surface-high text-ink">
          {POST_KIND_LABELS[post.kind]}
        </Chip>
        <Chip kind={scheduled ? 'agendado' : 'publicado'}>{scheduled ? 'Agendado' : 'Publicado'}</Chip>
        <button
          type="button"
          className="grid place-items-center w-8 h-8 ml-auto border border-line rounded-[50%] bg-surface-high text-ink text-[1rem] cursor-pointer [@media(max-width:899px)]:w-11 [@media(max-width:899px)]:h-11"
          onClick={onClose}
          aria-label="Fechar o detalhe"
        >
          ×
        </button>
      </div>

      <div className={cn(ART, ART_DRAWER)} data-tone={post.tone}>
        <ArtImage url={post.thumbnailUrl} />
        <p className="relative text-[0.75rem] opacity-85">
          {post.date} às {post.hour}
          {post.origin === 'painel' ? ' · Pelo painel' : ''}
        </p>
        <p className="relative font-display text-[1.25rem] font-semibold tracking-[-0.02em] leading-[1.2]">{post.title}</p>
      </div>

      {scheduled ? (
        <>
          <p className={EMPTY_NOTE}>Ainda não há números: o post sai em {post.date} às {post.hour}.</p>
          <div className="mt-auto">
            <Link className={btn('primary', 'flex w-full justify-center')} href="/calendario">
              Abrir no Calendário
            </Link>
          </div>
        </>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2">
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
              <Stat label="Tempo médio">{post.watchTime ?? <span className={NO_DATA}>sem números</span>}</Stat>
            )}
            {(isReel || post.skipRate !== null) && (
              <Stat label="Retenção">
                {post.skipRate === null ? (
                  <span className={NO_DATA}>sem números</span>
                ) : (
                  <small className="text-muted font-sans text-[0.75rem] tracking-[0]">
                    pulam no início <b className="text-danger font-mono font-medium">{post.skipRate}%</b>
                  </small>
                )}
              </Stat>
            )}
          </dl>

          <div className="grid gap-2.5 p-4 border border-line rounded-[14px] bg-surface">
            <div className={CARD_HEAD}>
              <span className={PN_EYEBROW} style={{ textTransform: 'none', letterSpacing: 0, fontFamily: 'var(--ff-body)', color: 'var(--ink)' }}>
                Como os números evoluíram
              </span>
              <span className={PN_EYEBROW}>{post.evolutionLabel}</span>
            </div>
            {post.evolution.length >= 2 ? (
              <LineChart id={`ev-${post.id}`} series={post.evolution} labels={[]} compact ariaLabel={`Alcance de ${post.title} a cada coleta`} />
            ) : (
              <p className={NO_DATA}>O gráfico aparece a partir da segunda coleta.</p>
            )}
          </div>

          {post.collectedAt && <p className={NO_DATA}>Números coletados em {post.collectedAt}.</p>}
          {post.note && <p className={NO_DATA}>{post.note}</p>}

          <div className="mt-auto">
            {post.permalink && (
              <a className={btn('quiet', 'flex w-full justify-center')} href={post.permalink} target="_blank" rel="noreferrer">
                Abrir no Instagram
              </a>
            )}
            {/* Número e texto de exemplo nunca alimentam uma geração nem um pedido */}
            <Link className={btn('primary', 'flex w-full justify-center')} href={demo ? '/' : variationHref(result)}>
              {demo ? 'Criar um post' : `Criar variação ${KIND_OF_VARIATION[post.kind]}`}
            </Link>
            {!demo && (
              <Link className={btn('quiet', 'flex w-full justify-center')} href={followUpOrderHref(result)}>
                Pedir continuação à agência
              </Link>
            )}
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
  initialSelectedId = null,
  demo = false
}: {
  posts: readonly PostCard[];
  headline: ReactNode;
  top?: ReactNode;
  initialSelectedId?: string | null;
  /** Modo de exemplo: os posts não são da empresa. */
  demo?: boolean;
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
      {selected && <Drawer post={selected} demo={demo} onClose={() => setSelectedId(null)} />}
    </>
  );
}
