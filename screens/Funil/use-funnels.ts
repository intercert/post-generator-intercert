'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FunnelBrief, FunnelListItem, FunnelPieceEdit, FunnelPieceView, FunnelStage, FunnelView } from '@/lib/agents/funnel-types';
import { plural, sendBatch } from '@/lib/agents/funnel-view';
import { useSearchParams } from 'next/navigation';
import { openItemHref } from '@/lib/campaign/steps';
import { archiveFunnel, createFunnel, getFunnel, listFunnels, sendPieces, updateFunnel, writePieceText } from './funnel-client';
import { onFunnelChanged } from './piece-work-store';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; funis: FunnelListItem[] };

/** O que a área principal mostra: o formulário de um funil novo ou um funil aberto. */
export type Selection = { kind: 'novo' } | { kind: 'funil'; id: string };

/** Recado sobre a última ação do dono (feito ou com erro), com um link opcional. */
export interface Notice {
  tone: 'ok' | 'erro';
  text: string;
  href?: string;
  linkLabel?: string;
}

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Põe o funil aberto na barra de endereço (`?id=…`) sem recarregar nem criar passo no histórico. */
function syncUrl(selection: Selection | null) {
  if (typeof window === 'undefined') return;
  const url = openItemHref({ passo: 'plano', parte: 'funil' }, selection?.kind === 'funil' ? selection.id : null, window.location.search);
  window.history.replaceState(window.history.state, '', url);
}

/** Estado da tela Funil: a lista, o funil aberto, o briefing em andamento e as ações do dono. */
export function useFunnels() {
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const params = useSearchParams();
  const urlId = params.get('id') ?? '';
  // Briefing vindo da Estratégia: abre o formulário em vez do funil mais novo
  const prefill = params.get('objetivo') ?? '';
  // `null` = o dono ainda não escolheu nada: vale o link (`?id=`), senão o funil mais novo, senão o formulário
  const [picked, setPicked] = useState<Selection | null>(null);
  const [loaded, setLoaded] = useState<{ id: string; funil: FunnelView } | null>(null);
  const [detailError, setDetailError] = useState<{ id: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [sending, setSending] = useState<FunnelStage | 'todas' | null>(null);
  const [writing, setWriting] = useState<string[]>([]);
  const [archiving, setArchiving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const reloadList = useCallback(async () => {
    try {
      const funis = await listFunnels();
      setList({ status: 'ok', funis });
    } catch (e) {
      setList((prev) => (prev.status === 'ok' ? prev : { status: 'error', message: messageOf(e, 'Não foi possível ler os funis.') }));
    }
  }, []);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  const selection: Selection | null = useMemo(() => {
    if (picked) return picked;
    if (urlId) return { kind: 'funil', id: urlId };
    if (prefill) return { kind: 'novo' };
    if (list.status === 'ok') return list.funis.length > 0 ? { kind: 'funil', id: list.funis[0].id } : { kind: 'novo' };
    return null;
  }, [picked, urlId, prefill, list]);

  const openId = selection?.kind === 'funil' ? selection.id : null;

  // O funil aberto
  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    getFunnel(openId)
      .then((funil) => {
        if (!cancelled) setLoaded({ id: openId, funil });
      })
      .catch((e: unknown) => {
        if (!cancelled) setDetailError({ id: openId, message: messageOf(e, 'Não foi possível abrir o funil.') });
      });
    return () => {
      cancelled = true;
    };
  }, [openId, retry]);

  const funil = openId && loaded?.id === openId ? loaded.funil : null;
  const detailMessage = openId && detailError?.id === openId ? detailError.message : null;
  const detailLoading = openId !== null && funil === null && detailMessage === null;

  const select = useCallback((next: Selection) => {
    setPicked(next);
    setNotice(null);
    setCreateError(null);
    syncUrl(next);
  }, []);

  const retryDetail = useCallback(() => {
    setDetailError(null);
    setRetry((n) => n + 1);
  }, []);

  /** Guarda um funil recebido do servidor (na tela e no resumo da lista). */
  const adopt = useCallback((next: FunnelView) => {
    setLoaded({ id: next.id, funil: next });
    setList((prev) =>
      prev.status === 'ok'
        ? {
            status: 'ok',
            funis: prev.funis.map((f) =>
              f.id === next.id ? { ...f, titulo: next.titulo, estado: next.estado, totalPecas: next.pecas.length, enviadas: next.pecas.filter((p) => p.requestId).length } : f
            )
          }
        : prev
    );
  }, []);

  // Um cartão enviou a própria peça: relê o funil, para os botões e a contagem acompanharem
  useEffect(
    () =>
      onFunnelChanged((id) => {
        if (id !== openId) return;
        getFunnel(id)
          .then(adopt)
          .catch(() => {
            // a tela segue com o que tinha
          });
      }),
    [openId, adopt]
  );

  /** O Arquiteto de funil monta o plano; o funil novo nasce em rascunho e abre na tela. */
  const create = useCallback(
    async (briefing: FunnelBrief): Promise<boolean> => {
      setCreateError(null);
      setNotice(null);
      setCreating(true);
      try {
        const created = await createFunnel(briefing);
        setLoaded({ id: created.funil.id, funil: created.funil });
        setPicked({ kind: 'funil', id: created.funil.id });
        syncUrl({ kind: 'funil', id: created.funil.id });
        window.scrollTo({ top: 0 });
        await reloadList();
        return true;
      } catch (e) {
        setCreateError(messageOf(e, 'Não foi possível montar o funil.'));
        // O servidor pode ter terminado depois de cortar a conexão: a lista mostra o funil se ele nasceu
        void reloadList();
        return false;
      } finally {
        setCreating(false);
      }
    },
    [reloadList]
  );

  /** Manda as peças do Instagram que faltam (todas ou de uma etapa) para a agência. */
  const send = useCallback(
    async (etapa?: FunnelStage) => {
      if (!funil) return;
      const batch = sendBatch(funil, etapa);
      if (!batch.podeEnviar) return;
      setNotice(null);
      setSending(etapa ?? 'todas');
      try {
        const result = await sendPieces(funil.id, { pecaIds: batch.ids });
        const rest = batch.limitado ? ` Ficaram ${plural(batch.total - batch.ids.length, 'peça', 'peças')} para um próximo envio.` : '';
        setNotice({
          tone: 'ok',
          text: `${plural(result.enviadas, 'peça enviada', 'peças enviadas')} à agência. O Redator escreve cada uma e você decide em Aprovações.${rest}`,
          href: '/?modo=pedir',
          linkLabel: 'Ver os pedidos'
        });
      } catch (e) {
        setNotice({ tone: 'erro', text: messageOf(e, 'Não foi possível enviar as peças.') });
      } finally {
        setSending(null);
        // Mesmo com erro, parte das peças pode ter ido: a tela confere no servidor
        try {
          adopt(await getFunnel(funil.id));
        } catch {
          // a tela segue com o que tinha
        }
      }
    },
    [funil, adopt]
  );

  /** Pede o texto de uma peça de apoio. */
  const writeText = useCallback(
    async (pieceId: string) => {
      if (!funil) return;
      const funnelId = funil.id;
      setNotice(null);
      setWriting((w) => [...w, pieceId]);
      try {
        const peca = await writePieceText(funnelId, pieceId);
        setLoaded((prev) => (prev && prev.id === funnelId ? { id: funnelId, funil: { ...prev.funil, pecas: prev.funil.pecas.map((p) => (p.id === peca.id ? peca : p)) } } : prev));
      } catch (e) {
        setNotice({ tone: 'erro', text: messageOf(e, 'Não foi possível escrever o texto.') });
      } finally {
        setWriting((w) => w.filter((id) => id !== pieceId));
      }
    },
    [funil]
  );

  /** Grava a edição de uma peça; devolve a mensagem de erro, ou null se deu certo. */
  const savePiece = useCallback(
    async (edit: FunnelPieceEdit): Promise<string | null> => {
      if (!funil) return 'Abra um funil antes de editar.';
      try {
        adopt(await updateFunnel(funil.id, { pecas: [edit] }));
        return null;
      } catch (e) {
        return messageOf(e, 'Não foi possível salvar a peça.');
      }
    },
    [funil, adopt]
  );

  /** Troca no funil aberto uma peça que o servidor devolveu (por exemplo, depois de ligá-la a um post). */
  const replacePiece = useCallback((peca: FunnelPieceView) => {
    setLoaded((prev) => (prev ? { id: prev.id, funil: { ...prev.funil, pecas: prev.funil.pecas.map((p) => (p.id === peca.id ? peca : p)) } } : prev));
  }, []);

  const archive = useCallback(async () => {
    if (!funil) return;
    setNotice(null);
    setArchiving(true);
    try {
      adopt(await archiveFunnel(funil.id));
      setNotice({ tone: 'ok', text: 'Funil arquivado. Ele fica só para consulta.' });
    } catch (e) {
      setNotice({ tone: 'erro', text: messageOf(e, 'Não foi possível arquivar o funil.') });
    } finally {
      setArchiving(false);
    }
  }, [funil, adopt]);

  return {
    list,
    reloadList,
    selection,
    select,
    funil,
    detailLoading,
    detailMessage,
    retryDetail,
    creating,
    createError,
    create,
    sending,
    send,
    writing,
    writeText,
    savePiece,
    replacePiece,
    archiving,
    archive,
    notice,
    dismissNotice: () => setNotice(null)
  };
}
