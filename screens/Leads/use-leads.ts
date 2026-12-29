'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FunnelListItem } from '@/lib/agents/funnel-types';
import { groupByStage, summarizeLeads, todayKey } from '@/lib/leads/lead';
import type { LeadEdit, LeadInput, LeadStage, LeadView } from '@/lib/leads/lead-types';
import { createLead, deleteLead, listFunnels, listLeads, updateLead } from './leads-client';

export type LeadsState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; leads: LeadView[] };
export type FunnelsState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; funis: FunnelListItem[] };

/** Recado sobre a última ação do dono (feita ou com erro). */
export interface Notice {
  tone: 'ok' | 'erro';
  text: string;
}

const EMPTY: LeadView[] = [];

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Estado da tela de leads: a lista (já filtrada por funil no servidor), os filtros, os funis e as ações do dono. */
export function useLeads() {
  const [state, setState] = useState<LeadsState>({ status: 'loading' });
  const [funnels, setFunnels] = useState<FunnelsState>({ status: 'loading' });
  const [funnelFilter, setFunnelFilter] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | ''>('');
  const [retry, setRetry] = useState(0);
  const [funnelsTry, setFunnelsTry] = useState(0);
  const [pending, setPending] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Sempre a última lista, para o "desfazer" de um movimento que falhou não usar uma cópia velha
  const latest = useRef<LeadView[]>([]);

  const adopt = useCallback((updater: (leads: LeadView[]) => LeadView[]) => {
    setState((prev) => {
      if (prev.status !== 'ok') return prev;
      const leads = updater(prev.leads);
      latest.current = leads;
      return { status: 'ok', leads };
    });
  }, []);

  // A lista; muda quando o filtro de funil muda (o servidor filtra) ou quando o dono pede para tentar de novo
  useEffect(() => {
    let cancelled = false;
    listLeads(funnelFilter || undefined)
      .then((r) => {
        if (cancelled) return;
        latest.current = r.leads;
        setState({ status: 'ok', leads: r.leads });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ status: 'error', message: messageOf(e, 'Não foi possível ler os leads.') });
      });
    return () => {
      cancelled = true;
    };
  }, [funnelFilter, retry]);

  // Os funis (para filtrar e para ligar o lead a um funil); falhar aqui não derruba o quadro
  useEffect(() => {
    let cancelled = false;
    listFunnels()
      .then((funis) => !cancelled && setFunnels({ status: 'ok', funis }))
      .catch((e: unknown) => !cancelled && setFunnels({ status: 'error', message: messageOf(e, 'Não foi possível ler os funis.') }));
    return () => {
      cancelled = true;
    };
  }, [funnelsTry]);

  const loadFunnels = useCallback(() => {
    setFunnels({ status: 'loading' });
    setFunnelsTry((n) => n + 1);
  }, []);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setRetry((n) => n + 1);
  }, []);

  const changeFunnelFilter = useCallback((id: string) => {
    setState({ status: 'loading' });
    setFunnelFilter(id);
  }, []);

  const leads = state.status === 'ok' ? state.leads : EMPTY;
  const summary = summarizeLeads(leads);
  const hoje = todayKey();
  const columns = groupByStage(leads, hoje);
  const funnelTitles = new Map((funnels.status === 'ok' ? funnels.funis : []).map((f) => [f.id, f.titulo]));

  /** Troca um lead pelo que o servidor devolveu; some da tela se ele já não cabe no filtro de funil. */
  const place = useCallback(
    (lead: LeadView) => {
      adopt((list) => {
        const fits = !funnelFilter || lead.funnelId === funnelFilter;
        const without = list.filter((l) => l.id !== lead.id);
        return fits ? [lead, ...without] : without;
      });
    },
    [adopt, funnelFilter]
  );

  /** Cadastra; devolve a mensagem de erro ou null se deu certo. */
  const create = useCallback(
    async (input: LeadInput): Promise<string | null> => {
      try {
        place(await createLead(input));
        setNotice({ tone: 'ok', text: `${input.nome} entrou no quadro, em “Novo”.` });
        return null;
      } catch (e) {
        return messageOf(e, 'Não foi possível cadastrar o lead.');
      }
    },
    [place]
  );

  /** Grava a edição; devolve a mensagem de erro ou null. */
  const edit = useCallback(
    async (id: string, changes: LeadEdit): Promise<string | null> => {
      try {
        place(await updateLead(id, changes));
        setNotice({ tone: 'ok', text: 'Lead atualizado.' });
        return null;
      } catch (e) {
        return messageOf(e, 'Não foi possível salvar o lead.');
      }
    },
    [place]
  );

  /** Move o cartão na hora e desfaz se o servidor recusar. */
  const move = useCallback(
    async (id: string, estagio: LeadStage) => {
      const before = latest.current.find((l) => l.id === id);
      if (!before || before.estagio === estagio || pending.includes(id)) return;
      setNotice(null);
      setPending((p) => [...p, id]);
      adopt((list) => list.map((l) => (l.id === id ? { ...l, estagio } : l)));
      try {
        const saved = await updateLead(id, { estagio });
        adopt((list) => list.map((l) => (l.id === id ? saved : l)));
      } catch (e) {
        adopt((list) => list.map((l) => (l.id === id ? { ...l, estagio: before.estagio } : l)));
        setNotice({ tone: 'erro', text: messageOf(e, `Não foi possível mover ${before.nome}.`) });
      } finally {
        setPending((p) => p.filter((x) => x !== id));
      }
    },
    [adopt, pending]
  );

  /** Exclui; devolve a mensagem de erro ou null. */
  const remove = useCallback(
    async (id: string): Promise<string | null> => {
      const name = latest.current.find((l) => l.id === id)?.nome ?? 'O lead';
      try {
        await deleteLead(id);
        adopt((list) => list.filter((l) => l.id !== id));
        setNotice({ tone: 'ok', text: `${name} foi excluído.` });
        return null;
      } catch (e) {
        return messageOf(e, 'Não foi possível excluir o lead.');
      }
    },
    [adopt]
  );

  return {
    state,
    reload,
    leads,
    summary,
    columns,
    hoje,
    funnels,
    loadFunnels,
    funnelTitles,
    funnelFilter,
    changeFunnelFilter,
    stageFilter,
    setStageFilter,
    pending,
    notice,
    dismissNotice: () => setNotice(null),
    place,
    create,
    edit,
    move,
    remove
  };
}
