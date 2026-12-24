'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { openItemHref } from '@/lib/campaign/steps';
import { createStrategy, deleteStrategy, getStrategy, listStrategies } from '@/lib/strategy/client';
import type { StrategyBrief, StrategyListItem, StrategyView } from '@/lib/strategy/types';
import { toListItem } from '@/lib/strategy/view';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; itens: StrategyListItem[] };

/** `id: null` é o formulário de uma estratégia nova. */
type Selection = { id: string | null };

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Põe a estratégia aberta na barra de endereço sem recarregar. */
function syncUrl(id: string | null) {
  window.history.replaceState(window.history.state, '', openItemHref({ passo: 'plano', parte: 'estrategia' }, id, window.location.search));
}

/** Estado da tela: a lista, a estratégia aberta e as ações do dono. */
export function useStrategies() {
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const params = useSearchParams();
  const urlId = params.get('id') ?? '';
  // Intenção vinda de outra tela: abre o formulário em vez da mais nova
  const prefill = params.get('intencao') ?? '';
  // `null` = o dono ainda não escolheu: vale o link (`?id=`), senão a mais nova, senão o formulário
  const [picked, setPicked] = useState<Selection | null>(null);
  const [loaded, setLoaded] = useState<StrategyView | null>(null);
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
      const itens = await listStrategies();
      setList({ status: 'ok', itens });
    } catch (e) {
      setList((prev) => (prev.status === 'ok' ? prev : { status: 'error', message: messageOf(e, 'Não foi possível ler as estratégias.') }));
    }
  }, []);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  const openId = picked ? picked.id : urlId || (!prefill && list.status === 'ok' ? (list.itens[0]?.id ?? null) : null);

  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    getStrategy(openId)
      .then((estrategia) => {
        if (!cancelled) setLoaded(estrategia);
      })
      .catch((e: unknown) => {
        if (!cancelled) setDetailError({ id: openId, message: messageOf(e, 'Não foi possível abrir a estratégia.') });
      });
    return () => {
      cancelled = true;
    };
  }, [openId, retry]);

  const estrategia = openId && loaded?.id === openId ? loaded : null;
  const detailMessage = openId && !estrategia && detailError?.id === openId ? detailError.message : null;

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
    async (briefing: StrategyBrief) => {
      setCreateError(null);
      setCreating(true);
      // Fixa o formulário na tela mesmo que a lista chegue durante a espera
      setPicked({ id: null });
      try {
        const created = await createStrategy(briefing);
        setLoaded(created);
        setList((prev) => ({ status: 'ok', itens: [toListItem(created), ...(prev.status === 'ok' ? prev.itens.filter((i) => i.id !== created.id) : [])] }));
        setPicked({ id: created.id });
        syncUrl(created.id);
        window.scrollTo({ top: 0 });
      } catch (e) {
        setCreateError(messageOf(e, 'Não foi possível montar a estratégia.'));
        // O servidor pode ter terminado depois de cortar a conexão: a lista mostra a estratégia se ela nasceu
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
        await deleteStrategy(id);
      } catch (e) {
        return messageOf(e, 'Não foi possível excluir a estratégia.');
      }
      const itens = list.status === 'ok' ? list.itens.filter((i) => i.id !== id) : [];
      setList({ status: 'ok', itens });
      if (openId === id) open(itens[0]?.id ?? null);
      void reloadList();
      return null;
    },
    [list, openId, open, reloadList]
  );

  return { list, reloadList, openId, open, estrategia, detailMessage, retryDetail, creating, createError, create, remove };
}
