'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiJson, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import {
  describeRefresh,
  formatCount,
  formatRate,
  interactionRate,
  isProvisional,
  sortPosts,
  type InsightPostView,
  type RefreshSummary,
  type SortDir,
  type SortKey
} from '@/lib/publishing/insights-view';

const COLUMNS: Array<{ key: SortKey; label: string; numeric: boolean }> = [
  { key: 'publishedAt', label: 'Publicado em', numeric: false },
  { key: 'reach', label: 'Alcance', numeric: true },
  { key: 'saved', label: 'Salvamentos', numeric: true },
  { key: 'shares', label: 'Compartilhamentos', numeric: true },
  { key: 'likes', label: 'Curtidas', numeric: true },
  { key: 'comments', label: 'Comentários', numeric: true },
  { key: 'total_interactions', label: 'Interações', numeric: true },
  { key: 'rate', label: 'Taxa de interação', numeric: true },
  { key: 'collectedAt', label: 'Coletado em', numeric: false }
];

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const day = (date: string) => date.split('-').reverse().join('/');

// Lista dos posts publicados com os últimos números. Os dados vêm de /api/insights (só da empresa atual, sem token).
export default function InsightsTable() {
  const [posts, setPosts] = useState<InsightPostView[] | null>(null);
  // Hora em que a lista chegou: o "provisório" é calculado com ela, e não com a hora do render
  const [loadedAt, setLoadedAt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'publishedAt', dir: 'desc' });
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
      })
      .catch((err: unknown) => alive && setLoadError(err instanceof Error ? err.message : 'Não foi possível ler os insights.'));
    return () => {
      alive = false;
    };
  }, [fetchPosts]);

  async function refresh() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/insights/atualizar', { method: 'POST' });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível atualizar os insights.'));
      const summary = await readKeepAliveJson<RefreshSummary>(res, 'Não foi possível atualizar os insights.');
      setNotice(describeRefresh(summary));
      // Mostra o que foi gravado, inclusive as falhas
      const data = await fetchPosts();
      setPosts(data.posts);
      setLoadedAt(Date.now());
      setLoadError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar os insights.');
    } finally {
      setBusy(false);
    }
  }

  function sortBy(key: SortKey) {
    setSort((current) => (current.key === key ? { key, dir: current.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }));
  }

  const sorted = useMemo(() => (posts ? sortPosts(posts, sort.key, sort.dir) : []), [posts, sort]);

  return (
    <section className="block" aria-labelledby="insights-titulo">
      <h2 id="insights-titulo" className="q">
        Posts publicados
      </h2>
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={refresh} disabled={busy || posts === null}>
          {busy ? 'Atualizando… pode levar alguns instantes' : 'Atualizar insights'}
        </button>
      </div>
      <p className="hint">
        A Meta pode levar até 48 horas para fechar os números de um post; por isso os posts novos aparecem como provisórios. O painel
        coleta de 6 em 6 horas na primeira semana e depois uma vez por dia, até o 30º dia.
      </p>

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
        <p className="hint">Nenhum post publicado pelo painel ainda. Quando você publicar um post no Instagram, os números dele aparecem aqui.</p>
      )}

      {posts !== null && posts.length > 0 && (
        <div className="insights-wrap">
          <table className="insights-table">
            <caption className="sr-only">Números dos posts publicados no Instagram, com os mais recentes primeiro</caption>
            <thead>
              <tr>
                <th scope="col">Post</th>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={col.numeric ? 'num' : undefined}
                    aria-sort={sort.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button type="button" className="sort-btn" onClick={() => sortBy(col.key)}>
                      {col.label}
                      <span aria-hidden="true">{sort.key === col.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((post) => {
                const v = post.ultima?.valores;
                const failed = post.tentativa && !post.tentativa.ok ? post.tentativa : null;
                return (
                  <PostRows key={post.publicationId} post={post} failed={failed}>
                    <td>{post.publishedAt ? when(post.publishedAt) : '—'}
                      {isProvisional(post.publishedAt, loadedAt) && <span className="badge-provisional" title="A Meta ainda pode mudar estes números">provisório</span>}
                    </td>
                    <td className="num">{formatCount(v?.reach)}</td>
                    <td className="num">{formatCount(v?.saved)}</td>
                    <td className="num">{formatCount(v?.shares)}</td>
                    <td className="num">{formatCount(v?.likes)}</td>
                    <td className="num">{formatCount(v?.comments)}</td>
                    <td className="num">{formatCount(v?.total_interactions)}</td>
                    <td className="num">{formatRate(interactionRate(v))}</td>
                    <td>{post.ultima ? when(post.ultima.collectedAt) : 'ainda não coletado'}</td>
                  </PostRows>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** A linha do post e, abaixo dela, o motivo da última falha ou o aviso de números parciais. */
function PostRows({ post, failed, children }: { post: InsightPostView; failed: { collectedAt: string; motivo: string | null } | null; children: React.ReactNode }) {
  const note = failed ? `A última tentativa (${when(failed.collectedAt)}) falhou: ${failed.motivo ?? 'motivo não informado.'}` : post.ultima?.aviso ?? null;
  return (
    <>
      <tr>
        <th scope="row" className="post-cell">
          <span className="post-date">
            {day(post.date)}
            {post.slot > 1 ? ` · post ${post.slot}` : ''}
          </span>
          <span className="post-excerpt">{post.legenda}</span>
        </th>
        {children}
      </tr>
      {note && (
        <tr className={failed ? 'row-note row-fail' : 'row-note'}>
          <td colSpan={COLUMNS.length + 1}>{note}</td>
        </tr>
      )}
    </>
  );
}
