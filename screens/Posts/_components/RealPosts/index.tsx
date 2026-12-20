'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EMPTY_NOTE, ERROR, NOTICE_OK, NO_DATA, PAGE, btn } from '@/styles/conta';
import Hot from '@/components/ui/Hot';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { apiJson, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import {
  cardOfMedia,
  collectedLabel,
  countSince,
  describeMediaRefresh,
  reachShareOf,
  type MediaPostView,
  type MediaRefreshSummary
} from '@/lib/publishing/media-view';
import PostsPanel from '../PostsPanel';

const WINDOW_DAYS = 30;

/** Data da coleta mais recente entre todos os posts (a de números ou a última tentativa), em ISO. */
function lastCollection(posts: readonly MediaPostView[]): string | null {
  let last: string | null = null;
  for (const p of posts) for (const at of [p.ultima?.collectedAt, p.tentativa?.collectedAt]) if (at && (!last || at > last)) last = at;
  return last;
}

/**
 * Posts da conta com dados reais da Meta (modo de exemplo desligado). Os dados vêm de /api/midia, só da empresa atual e
 * sem token. Filtrar e ordenar usam o que já foi coletado; só "Atualizar agora" chama a Meta.
 */
export default function RealPosts() {
  const [posts, setPosts] = useState<MediaPostView[] | null>(null);
  // Hora em que a lista chegou: a janela de 30 dias da frase é calculada com ela, e não com a hora do render
  const [loadedAt, setLoadedAt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchPosts = useCallback(() => apiJson<{ posts: MediaPostView[] }>('/api/midia', { cache: 'no-store' }), []);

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

  async function refresh() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/midia/atualizar', { method: 'POST' });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível atualizar os números.'));
      const summary = await readKeepAliveJson<MediaRefreshSummary>(res, 'Não foi possível atualizar os números.');
      setNotice(describeMediaRefresh(summary));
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

  const cards = useMemo(() => (posts ?? []).map(cardOfMedia), [posts]);
  const last = posts ? lastCollection(posts) : null;

  const top = (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={NO_DATA}>
          {last ? `Última coleta: ${collectedLabel(last)}.` : 'Ainda não houve coleta.'}
        </p>
        <button type="button" className={btn('primary')} onClick={refresh} disabled={busy || posts === null}>
          {busy ? 'Atualizando… pode levar alguns instantes' : 'Atualizar agora'}
        </button>
      </div>
      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </div>
  );

  if (loadError) {
    return (
      <main className={PAGE}>
        <PageHeader href="/posts" />
        {top}
        <div role="alert" className={ERROR}>
          <p>{loadError}</p>
          <button type="button" className={btn('quiet', 'mt-2')} onClick={() => window.location.reload()}>
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }

  if (posts === null) {
    return (
      <main className={PAGE} aria-busy="true">
        <PageHeader href="/posts" />
        <Sentence>Seus posts</Sentence>
        <p className={EMPTY_NOTE} role="status">Carregando…</p>
        <SkeletonCard />
      </main>
    );
  }

  if (posts.length === 0) {
    return (
      <main className={PAGE}>
        <PageHeader href="/posts" />
        {top}
        <NoDataState title="Ainda não coletamos os posts desta conta">
          O painel lista os posts e reels do Instagram a cada rodada de coleta. Conecte a conta e use “Atualizar agora” para trazer a primeira lista agora.
        </NoDataState>
      </main>
    );
  }

  const reelShare = reachShareOf('reel', cards);
  return (
    <PostsPanel
      posts={cards}
      top={top}
      headline={
        <Sentence>
          Foram <Hot>{countSince(cards, loadedAt, WINDOW_DAYS)} publicações</Hot> nos últimos {WINDOW_DAYS} dias
          {reelShare === null ? '.' : (
            <>
              , com os <span className="text-pop-text">Reels</span> puxando {reelShare}% do alcance.
            </>
          )}
        </Sentence>
      }
    />
  );
}
