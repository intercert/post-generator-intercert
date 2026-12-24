'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { openItemHref } from '@/lib/campaign/steps';
import { createResearch, deleteResearch, getResearch, listResearches } from '@/lib/research/client';
import type { ResearchListItem, ResearchRequest, ResearchView } from '@/lib/research/types';
import { toListItem } from '@/lib/research/view';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; itens: ResearchListItem[] };

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Põe a pesquisa aberta na barra de endereço sem recarregar. */
function syncUrl(id: string | null) {
  window.history.replaceState(window.history.state, '', openItemHref({ passo: 'plano', parte: 'pesquisa' }, id, window.location.search));
}

/** Estado da tela: a lista, a pesquisa aberta e as ações do dono. */
export function useResearches() {
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const urlId = useSearchParams().get('id') ?? '';
  // `null` = o dono ainda não escolheu: vale o link (`?id=`), senão a mais nova, senão o formulário (`id: null`)
  const [picked, setPicked] = useState<{ id: string | null } | null>(null);
  const [loaded, setLoaded] = useState<ResearchView | null>(null);
  const [detailError, setDetailError] = useState<{ id: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // Um link que troca o `?id=` sem sair desta parte vale mais que a escolha anterior
  const [seenId, setSeenId] = useState(urlId);
  if (urlId !== seenId) {
    setSeenId(urlId);
    if (picked && picked.id !== (urlId || null)) setPicked(null);
  }

  const reloadList = useCallback(async () => {
    try {
      const itens = await listResearches();
      setList({ status: 'ok', itens });
    } catch (e) {
      setList((prev) => (prev.status === 'ok' ? prev : { status: 'error', message: messageOf(e, 'Não foi possível ler as pesquisas.') }));
    }
  }, []);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  const openId = picked ? picked.id : urlId || (list.status === 'ok' ? (list.itens[0]?.id ?? null) : null);

  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    getResearch(openId)
      .then((pesquisa) => {
        if (!cancelled) setLoaded(pesquisa);
      })
      .catch((e: unknown) => {
        if (!cancelled) setDetailError({ id: openId, message: messageOf(e, 'Não foi possível abrir a pesquisa.') });
      });
    return () => {
      cancelled = true;
    };
  }, [openId, retry]);

  const pesquisa = openId && loaded?.id === openId ? loaded : null;
  const detailMessage = openId && !pesquisa && detailError?.id === openId ? detailError.message : null;

  const open = useCallback((id: string | null) => {
    setPicked({ id });
    setCreateError(null);
    setDetailError(null);
    syncUrl(id);
  }, []);

  const retryDetail = useCallback(() => {
    setDetailError(null);
    setRetry((n) => n + 1);
  }, []);

  const create = useCallback(
    async (request: ResearchRequest) => {
      setCreateError(null);
      setCreating(true);
      // Fixa o formulário na tela mesmo que a lista chegue durante a espera
      setPicked({ id: null });
      try {
        const created = await createResearch(request);
        setLoaded(created);
        setList((prev) => ({ status: 'ok', itens: [toListItem(created), ...(prev.status === 'ok' ? prev.itens.filter((i) => i.id !== created.id) : [])] }));
        setPicked({ id: created.id });
        syncUrl(created.id);
        window.scrollTo({ top: 0 });
      } catch (e) {
        setCreateError(messageOf(e, 'Não foi possível fazer a pesquisa.'));
        // O servidor pode ter terminado depois de cortar a conexão
        void reloadList();
      } finally {
        setCreating(false);
      }
    },
    [reloadList]
  );

  /** Exclui; devolve a mensagem de erro, ou null se deu certo. */
  const remove = useCallback(
    async (id: string): Promise<string | null> => {
      try {
        await deleteResearch(id);
      } catch (e) {
        return messageOf(e, 'Não foi possível excluir a pesquisa.');
      }
      const itens = list.status === 'ok' ? list.itens.filter((i) => i.id !== id) : [];
      setList({ status: 'ok', itens });
      if (openId === id) open(itens[0]?.id ?? null);
      void reloadList();
      return null;
    },
    [list, openId, open, reloadList]
  );

  return { list, reloadList, openId, open, pesquisa, detailMessage, retryDetail, creating, createError, create, remove };
}
