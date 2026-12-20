'use client';

import { useCallback, useEffect, useState } from 'react';
import { useQueryParam } from '@/hooks/use-query-param';
import { createScript, deleteScript, getScript, listScripts } from '@/lib/video/client';
import type { VideoBrief, VideoListItem, VideoView } from '@/lib/video/types';
import { toListItem } from '@/lib/video/view';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; itens: VideoListItem[] };

/** `id: null` é o formulário de um roteiro novo. */
type Selection = { id: string | null };

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Põe o roteiro aberto na barra de endereço sem recarregar. */
function syncUrl(id: string | null) {
  window.history.replaceState(window.history.state, '', id ? `/roteiros?id=${encodeURIComponent(id)}` : '/roteiros');
}

/** Estado da tela: a lista, o roteiro aberto e as ações do dono. */
export function useScripts() {
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const urlId = useQueryParam('id');
  // Pedido vindo de outra tela: abre o formulário em vez do mais novo
  const prefill = useQueryParam('pedido');
  // `null` = o dono ainda não escolheu: vale o link (`?id=`), senão o mais novo, senão o formulário
  const [picked, setPicked] = useState<Selection | null>(null);
  const [loaded, setLoaded] = useState<VideoView | null>(null);
  const [detailError, setDetailError] = useState<{ id: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const reloadList = useCallback(async () => {
    try {
      const itens = await listScripts();
      setList({ status: 'ok', itens });
    } catch (e) {
      setList((prev) => (prev.status === 'ok' ? prev : { status: 'error', message: messageOf(e, 'Não foi possível ler os roteiros.') }));
    }
  }, []);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  const openId = picked ? picked.id : urlId || (!prefill && list.status === 'ok' ? (list.itens[0]?.id ?? null) : null);

  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    getScript(openId)
      .then((roteiro) => {
        if (!cancelled) setLoaded(roteiro);
      })
      .catch((e: unknown) => {
        if (!cancelled) setDetailError({ id: openId, message: messageOf(e, 'Não foi possível abrir o roteiro.') });
      });
    return () => {
      cancelled = true;
    };
  }, [openId, retry]);

  const roteiro = openId && loaded?.id === openId ? loaded : null;
  const detailMessage = openId && !roteiro && detailError?.id === openId ? detailError.message : null;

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
    async (briefing: VideoBrief) => {
      setCreateError(null);
      setCreating(true);
      // Fixa o formulário na tela mesmo que a lista chegue durante a espera
      setPicked({ id: null });
      try {
        const created = await createScript(briefing);
        setLoaded(created);
        setList((prev) => ({ status: 'ok', itens: [toListItem(created), ...(prev.status === 'ok' ? prev.itens.filter((i) => i.id !== created.id) : [])] }));
        setPicked({ id: created.id });
        syncUrl(created.id);
        window.scrollTo({ top: 0 });
      } catch (e) {
        setCreateError(messageOf(e, 'Não foi possível escrever o roteiro.'));
        // O servidor pode ter terminado depois de cortar a conexão: a lista mostra o roteiro se ele nasceu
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
        await deleteScript(id);
      } catch (e) {
        return messageOf(e, 'Não foi possível excluir o roteiro.');
      }
      const itens = list.status === 'ok' ? list.itens.filter((i) => i.id !== id) : [];
      setList({ status: 'ok', itens });
      if (openId === id) open(itens[0]?.id ?? null);
      void reloadList();
      return null;
    },
    [list, openId, open, reloadList]
  );

  return { list, reloadList, openId, open, roteiro, detailMessage, retryDetail, creating, createError, create, remove };
}
