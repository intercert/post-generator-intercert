'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { FunnelResults } from '@/lib/agents/funnel-results-types';
import { postOptions } from '@/lib/agents/funnel-results-view';
import { getResults, linkPiecePost, listSavedPosts } from '../../results-client';
import type { FunnelMeasureProviderProps, MeasureValue, SavedPost } from './types';

const MeasureContext = createContext<MeasureValue | null>(null);

/** Quem mede o funil aberto: lê os resultados, lista os posts para ligar e grava os vínculos. Fica em volta do painel e das peças. */
export function FunnelMeasureProvider({ funil, onPieceChange, children }: FunnelMeasureProviderProps) {
  const funnelId = funil.id;
  const [loaded, setLoaded] = useState<{ id: string; results: FunnelResults } | null>(null);
  const [failed, setFailed] = useState<{ id: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState<SavedPost[] | null>(null);
  const [postsError, setPostsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getResults(funnelId)
      .then((results) => {
        if (cancelled) return;
        setLoaded({ id: funnelId, results });
        setFailed(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setFailed({ id: funnelId, message: e instanceof Error ? e.message : 'Não foi possível ler os resultados do funil.' });
      });
    return () => {
      cancelled = true;
    };
  }, [funnelId, retry]);

  const results = loaded?.id === funnelId ? loaded.results : null;
  const error = failed?.id === funnelId ? failed.message : null;
  const loading = results === null && error === null;
  const reload = useCallback(() => setRetry((n) => n + 1), []);

  const byPiece = useMemo(() => new Map((results?.etapas ?? []).flatMap((e) => e.porPeca).map((p) => [p.pecaId, p])), [results]);
  const pieceResult = useCallback((pieceId: string) => byPiece.get(pieceId) ?? null, [byPiece]);

  const loadPosts = useCallback(() => {
    setPostsError(null);
    listSavedPosts()
      .then(setSaved)
      .catch((e: unknown) => setPostsError(e instanceof Error ? e.message : 'Não foi possível ler os posts do calendário.'));
  }, []);

  const posts = useMemo(() => (saved ? postOptions(saved) : null), [saved]);
  const used = useMemo(() => new Map(funil.pecas.filter((p) => p.postDate !== null && p.postSlot !== null).map((p) => [`${p.postDate}:${p.postSlot}`, p.titulo])), [funil.pecas]);

  const link = useCallback(
    async (pieceId: string, post: { date: string; slot: number } | null) => {
      try {
        onPieceChange(await linkPiecePost(funnelId, pieceId, post));
        reload();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : 'Não foi possível ligar a peça ao post.';
      }
    },
    [funnelId, onPieceChange, reload]
  );

  const value = useMemo<MeasureValue>(
    () => ({ funnelId, results, error, loading, reload, pieceResult, posts, postsError, loadPosts, used, link }),
    [funnelId, results, error, loading, reload, pieceResult, posts, postsError, loadPosts, used, link]
  );
  return <MeasureContext.Provider value={value}>{children}</MeasureContext.Provider>;
}

/** O que a medição do funil aberto oferece; nulo fora do provedor (a peça então não mostra o bloco de ligar). */
export const useMeasure = (): MeasureValue | null => useContext(MeasureContext);
