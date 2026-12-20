'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RequestDetail, RequestView } from '@/lib/agents/order-types';
import { progressLine } from '@/lib/agents/request-view';
import type { Briefing } from '@/lib/agents/task-types';
import { cancelOrder, createOrder, getOrder, listOrders, runOrder } from '@/lib/agents/orders-client';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; pedidos: RequestView[] };

/** O que a agência está fazendo agora por causa de um clique do dono (criar ou executar). */
export interface Work {
  /** O pedido em andamento; nulo enquanto o plano ainda está sendo feito. */
  id: string | null;
  line: string;
}

const POLL_MS = 3000;
const BACKGROUND_POLL_MS = 6000;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Estado da tela Pedidos: a lista, o pedido aberto e o trabalho em curso. */
export function useOrders() {
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    try {
      const pedidos = await listOrders();
      if (alive.current) setList({ status: 'ok', pedidos });
    } catch (e) {
      if (alive.current) setList((prev) => (prev.status === 'ok' ? prev : { status: 'error', message: messageOf(e, 'Não foi possível ler os pedidos.') }));
    }
  }, []);

  const refreshDetail = useCallback(async (id: string) => {
    try {
      const pedido = await getOrder(id);
      if (alive.current) setDetail((prev) => (prev && prev.id !== id && prev.id !== pedido.id ? prev : pedido));
      return pedido;
    } catch {
      return null;
    }
  }, []);

  // A lista inicial
  useEffect(() => {
    void reload();
  }, [reload]);

  // O pedido aberto
  useEffect(() => {
    if (!openId) return;
    void refreshDetail(openId);
  }, [openId, refreshDetail]);

  // Pedido que segue em andamento no servidor (a página foi recarregada no meio): acompanha sem o dono pedir
  const running = list.status === 'ok' && list.pedidos.some((p) => p.estado === 'em_andamento');
  useEffect(() => {
    if (!running || work) return;
    const timer = setInterval(() => {
      void reload();
      if (openId) void refreshDetail(openId);
    }, BACKGROUND_POLL_MS);
    return () => clearInterval(timer);
  }, [running, work, openId, reload, refreshDetail]);

  /** Acompanha as tarefas do pedido enquanto o servidor executa, para a tela mostrar quem está trabalhando. */
  const watch = useCallback(
    (id: string) => {
      const timer = setInterval(() => {
        void refreshDetail(id).then((pedido) => {
          if (pedido && alive.current) setWork((w) => (w && w.id === id ? { id, line: progressLine(pedido.tarefas) } : w));
        });
      }, POLL_MS);
      return () => clearInterval(timer);
    },
    [refreshDetail]
  );

  const open = useCallback((id: string | null) => {
    setOpenId(id);
    setDetail((prev) => (prev && prev.id === id ? prev : null));
  }, []);

  const execute = useCallback(
    async (id: string, refazer = false) => {
      setError(null);
      setWork({ id, line: 'Colocando as tarefas para rodar…' });
      const stop = watch(id);
      try {
        const result = await runOrder(id, refazer);
        if (alive.current) {
          setDetail(result.pedido);
          if (result.execucao.interrompida) setError(result.execucao.interrompida);
        }
      } catch (e) {
        if (alive.current) setError(messageOf(e, 'Não foi possível executar o pedido.'));
      } finally {
        stop();
        if (alive.current) setWork(null);
        await reload();
        await refreshDetail(id);
      }
    },
    [watch, reload, refreshDetail]
  );

  /** O pedido novo: o coordenador planeja e, logo em seguida, os agentes executam. */
  const submit = useCallback(
    async (briefing: Briefing): Promise<boolean> => {
      setError(null);
      setNotices([]);
      setWork({ id: null, line: 'O coordenador está planejando o pedido…' });
      let created;
      try {
        created = await createOrder(briefing);
      } catch (e) {
        if (alive.current) {
          setError(messageOf(e, 'Não foi possível criar o pedido.'));
          setWork(null);
        }
        return false;
      }
      if (alive.current) {
        setNotices(created.avisos);
        setOpenId(created.pedido.id);
        setDetail(created.pedido);
        setWork({ id: created.pedido.id, line: progressLine(created.pedido.tarefas) });
      }
      await reload();
      await execute(created.pedido.id);
      return true;
    },
    [reload, execute]
  );

  const cancel = useCallback(
    async (id: string) => {
      setError(null);
      try {
        const pedido = await cancelOrder(id);
        if (alive.current) setDetail(pedido);
      } catch (e) {
        if (alive.current) setError(messageOf(e, 'Não foi possível cancelar o pedido.'));
      }
      await reload();
    },
    [reload]
  );

  return { list, reload, openId, open, detail: detail && detail.id === openId ? detail : null, work, error, notices, submit, execute, cancel, clearError: () => setError(null) };
}
