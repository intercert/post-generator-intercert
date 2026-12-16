'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiJson, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import {
  POST_FILTERS,
  POST_FILTER_LABELS,
  countOrNoData,
  describeRefresh,
  filterPosts,
  formatRate,
  hasFailed,
  interactionRate,
  isProvisional,
  openingSentence,
  sortPosts,
  type InsightPostView,
  type PostFilter,
  type RefreshSummary,
  type SortDir,
  type SortKey
} from '@/lib/publishing/insights-view';

const SORTS: Array<{ id: string; label: string; key: SortKey; dir: SortDir }> = [
  { id: 'recentes', label: 'Mais recentes', key: 'publishedAt', dir: 'desc' },
  { id: 'antigos', label: 'Mais antigos', key: 'publishedAt', dir: 'asc' },
  { id: 'alcance', label: 'Maior alcance', key: 'reach', dir: 'desc' },
  { id: 'interacoes', label: 'Mais interações', key: 'total_interactions', dir: 'desc' },
  { id: 'taxa', label: 'Maior taxa de interação', key: 'rate', dir: 'desc' },
  { id: 'salvos', label: 'Mais salvamentos', key: 'saved', dir: 'desc' }
];

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const day = (date: string) => date.split('-').reverse().join('/');
const imageOf = (post: InsightPostView) => `/api/posts/${post.date}/image?slot=${post.slot}`;

// Posts publicados no Instagram com os últimos números coletados. Os dados vêm de /api/insights (só da empresa
// atual, sem token). Filtrar e ordenar usam o que já foi coletado, sem chamar a Meta.
export default function PostsGrid() {
  const [posts, setPosts] = useState<InsightPostView[] | null>(null);
  // Hora em que a lista chegou: o "provisório" é calculado com ela, e não com a hora do render
  const [loadedAt, setLoadedAt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<PostFilter>('todos');
  const [sortId, setSortId] = useState('recentes');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchPosts = useCallback(() => apiJson<{ posts: InsightPostView[] }>('/api/insights', { cache: 'no-store' }), []);

  useEffect(() => {
    let alive = true;
    fetchPosts()
      .then((data) => {
        if (!alive) return;
        setPosts(data.posts);
        setLoadedAt(Date.now());
        // O Next guarda a tela ao sair dela; ao voltar, uma falha antiga não pode ficar sobre os dados novos.
        setLoadError('');
      })
      .catch((err: unknown) => alive && setLoadError(err instanceof Error ? err.message : 'Não foi possível ler os posts.'));
    return () => {
      alive = false;
    };
  }, [fetchPosts]);

  // Esc fecha a gaveta de detalhe.
  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedId(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedId]);

  async function refresh() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/insights/atualizar', { method: 'POST' });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível atualizar os números.'));
      const summary = await readKeepAliveJson<RefreshSummary>(res, 'Não foi possível atualizar os números.');
      setNotice(describeRefresh(summary));
      // Mostra o que foi gravado, inclusive as falhas
      const data = await fetchPosts();
      setPosts(data.posts);
      setLoadedAt(Date.now());
      setLoadError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar os números.');
    } finally {
      setBusy(false);
    }
  }

  const visible = useMemo(() => {
    if (!posts) return [];
    const sort = SORTS.find((s) => s.id === sortId) ?? SORTS[0];
    return sortPosts(filterPosts(posts, filter, loadedAt), sort.key, sort.dir);
  }, [posts, filter, sortId, loadedAt]);

  const selected = posts?.find((p) => p.publicationId === selectedId) ?? null;
  const sentence = openingSentence(posts ?? []);

  return (
    <>
      <header className="masthead page-head">
        <h1 className="page-sentence">
          <span className="page-sentence-hl">{posts === null ? 'Seus posts' : sentence.highlight}</span>
          {posts !== null && sentence.rest}
        </h1>
        <button type="button" className="btn btn-primary" onClick={refresh} disabled={busy || posts === null}>
          {busy ? 'Coletando… pode levar alguns instantes' : 'Coletar agora'}
        </button>
      </header>

      {notice && (
        <p className="notice-ok" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}

      {posts === null && !loadError && <p className="hint">Carregando…</p>}
      {posts !== null && posts.length === 0 && (
        <section className="empty-state">
          <h2>Ainda não temos posts para mostrar</h2>
          <p>Quando você publicar um post no Instagram pelo painel, ele aparece aqui com os números.</p>
        </section>
      )}

      {posts !== null && posts.length > 0 && (
        <div className="posts-layout" data-open={selected ? 'true' : undefined}>
          <section aria-label="Posts publicados">
            <div className="posts-toolbar">
              <div className="segmented" role="group" aria-label="Filtrar posts">
                {POST_FILTERS.map((id) => (
                  <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                    {POST_FILTER_LABELS[id]}
                  </button>
                ))}
              </div>
              <label className="sort-select">
                <span className="sr-only">Ordenar por</span>
                <select className="input" value={sortId} onChange={(e) => setSortId(e.target.value)}>
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="hint">
              A Meta pode levar até 48 horas para fechar os números de um post; por isso os posts novos aparecem como provisórios. O
              painel coleta de 6 em 6 horas na primeira semana e depois uma vez por dia, até o 30º dia.
            </p>

            {visible.length === 0 ? (
              <p className="hint">Nenhum post neste filtro.</p>
            ) : (
              <ul className="post-grid">
                {visible.map((post) => {
                  const v = post.ultima?.valores;
                  const isSelected = post.publicationId === selectedId;
                  return (
                    <li key={post.publicationId}>
                      <button
                        type="button"
                        className="post-tile"
                        aria-pressed={isSelected}
                        aria-label={`Post de ${day(post.date)}${post.slot > 1 ? `, post ${post.slot}` : ''}. Ver detalhes`}
                        onClick={() => setSelectedId(isSelected ? null : post.publicationId)}
                      >
                        <span className="post-thumb">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={imageOf(post)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                          <span className="chip-type">Feed</span>
                          <span className="chip-origin">Pelo painel</span>
                        </span>
                        <span className="post-tile-body">
                          <span className="post-tile-top">
                            <span className="post-date">{day(post.date)}</span>
                            {isProvisional(post.publishedAt, loadedAt) && <span className="chip-provisional">provisório</span>}
                            {hasFailed(post) && <span className="chip-failed">falhou</span>}
                          </span>
                          <span className="post-metrics">
                            <span>
                              <small>Alcance</small>
                              <b className={v?.reach == null ? 'no-data' : undefined}>{countOrNoData(v?.reach)}</b>
                            </span>
                            <span>
                              <small>Interações</small>
                              <b className={v?.total_interactions == null ? 'no-data' : undefined}>{countOrNoData(v?.total_interactions)}</b>
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {selected && <PostDrawer post={selected} loadedAt={loadedAt} onClose={() => setSelectedId(null)} />}
        </div>
      )}
    </>
  );
}

/** Gaveta com os números completos do post selecionado e a data da coleta. */
function PostDrawer({ post, loadedAt, onClose }: { post: InsightPostView; loadedAt: number; onClose: () => void }) {
  const v = post.ultima?.valores;
  const failed = post.tentativa && !post.tentativa.ok ? post.tentativa : null;
  const note = failed ? `A última tentativa (${when(failed.collectedAt)}) falhou: ${failed.motivo ?? 'motivo não informado.'}` : post.ultima?.aviso ?? null;
  const rows: Array<[string, string, boolean]> = [
    ['Alcance', countOrNoData(v?.reach), v?.reach == null],
    ['Salvamentos', countOrNoData(v?.saved), v?.saved == null],
    ['Compartilhamentos', countOrNoData(v?.shares), v?.shares == null],
    ['Curtidas', countOrNoData(v?.likes), v?.likes == null],
    ['Comentários', countOrNoData(v?.comments), v?.comments == null],
    ['Interações', countOrNoData(v?.total_interactions), v?.total_interactions == null],
    ['Taxa de interação', formatRate(interactionRate(v)), interactionRate(v) === null]
  ];

  return (
    <aside className="drawer" aria-label={`Detalhes do post de ${day(post.date)}`}>
      <header className="drawer-head">
        <div>
          <h2>
            Post de {day(post.date)}
            {post.slot > 1 ? ` · post ${post.slot}` : ''}
          </h2>
          <p className="hint">Publicado em {when(post.publishedAt)}</p>
        </div>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar detalhes">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <span className="post-thumb post-thumb-large">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageOf(post)} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      </span>
      <p className="drawer-caption">{post.legenda}</p>

      {isProvisional(post.publishedAt, loadedAt) && <p className="chip-provisional">provisório: a Meta ainda pode mudar estes números</p>}

      <dl className="drawer-metrics">
        {rows.map(([label, value, empty]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={empty ? 'no-data' : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">{post.ultima ? `Coletado em ${when(post.ultima.collectedAt)}` : 'Os números deste post ainda não foram coletados.'}</p>
      {note && (
        <p className={failed ? 'error' : 'notice-ok'} role={failed ? 'alert' : 'status'}>
          {note}
        </p>
      )}
    </aside>
  );
}
