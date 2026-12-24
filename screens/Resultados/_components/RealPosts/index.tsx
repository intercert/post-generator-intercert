'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EMPTY_NOTE, ERROR, NOTICE_OK, NO_DATA, btn } from '@/styles/conta';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { apiJson, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import {
  cardOfMedia,
  collectedLabel,
  describeMediaRefresh,
  reachShareOf,
  type MediaPostView,
  type MediaRefreshSummary
} from '@/lib/publishing/media-view';
import { periodSuffix, resultsHref, withinPeriod } from '../../view-state';
import PostsPanel from '../PostsPanel';
import type { RealPostsProps } from './types';

/** Data da coleta mais recente entre todos os posts (a de números ou a última tentativa), em ISO. */
function lastCollection(posts: readonly MediaPostView[]): string | null {
  let last: string | null = null;
  for (const p of posts) for (const at of [p.ultima?.collectedAt, p.tentativa?.collectedAt]) if (at && (!last || at > last)) last = at;
  return last;
}

/**
 * Publicações da conta com dados reais da Meta (modo de exemplo desligado). Os dados vêm de /api/midia, só da empresa atual e
 * sem token. Filtrar e ordenar usam o que já foi coletado; só "Atualizar agora" chama a Meta.
 */
export default function RealPosts({ period }: RealPostsProps) {
  const [posts, setPosts] = useState<MediaPostView[] | null>(null);
  // Hora em que a lista chegou: o recorte do período é calculado com ela, e não com a hora do render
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
  const inPeriod = useMemo(() => cards.filter((c) => withinPeriod(c.sortAt, loadedAt, period)), [cards, loadedAt, period]);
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
      <>
        {top}
        <div role="alert" className={ERROR}>
          <p>{loadError}</p>
          <button type="button" className={btn('quiet', 'mt-2')} onClick={() => window.location.reload()}>
            Tentar de novo
          </button>
        </div>
      </>
    );
  }

  if (posts === null) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <p className={EMPTY_NOTE} role="status">Carregando…</p>
        <SkeletonCard />
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <>
        {top}
        <NoDataState title="Ainda não coletamos os posts desta conta">
          O painel lista os posts e reels do Instagram a cada rodada de coleta. Conecte a conta e use “Atualizar agora” para trazer a primeira lista agora.
        </NoDataState>
      </>
    );
  }

  const reelShare = reachShareOf('reel', inPeriod);
  return (
    <PostsPanel
      posts={inPeriod}
      top={top}
      emptyNote={<Link href={resultsHref({ view: 'publicacoes', period: 'tudo' })}>Ver tudo o que foi coletado</Link>}
      headline={
        <Sentence>
          {inPeriod.length === 0 ? (
            <>Nada foi publicado{periodSuffix(period)}.</>
          ) : reelShare === null ? (
            <>O que foi publicado{periodSuffix(period)}.</>
          ) : (
            <>
              Os <span className="text-pop-text">Reels</span> puxaram {reelShare}% do alcance{periodSuffix(period)}.
            </>
          )}
        </Sentence>
      }
    />
  );
}
