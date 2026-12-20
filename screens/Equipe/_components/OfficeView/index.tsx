'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { decideItem, type InboxResponse } from '@/lib/agents/inbox-client';
import NextStepBlock from '@/components/ui/NextStepBlock';
import { BTN_PRIMARY, BTN_QUIET } from '@/styles/painel';
import { stepOfResult, type NextStep } from '@/lib/agents/next-step';
import { deskOf } from '@/lib/agents/office';
import DeskArt from '../DeskArt';
import { PLACES, iso, points } from '../../office';
import type { OfficeViewProps } from './types';

const FLOOR = 900;

/** A agência vista de cima: cada agente na sua mesa e, ao lado, o que espera a decisão do dono. */
export default function OfficeView({ agents, selected, onOpen }: OfficeViewProps) {
  const { state, reload } = useAccountData<InboxResponse>('/api/agentes/aprovacoes');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // O que foi aprovado por último e para onde ele vai agora
  const [approved, setApproved] = useState<{ id: string; titulo: string; passo: NextStep } | null>(null);
  const pending = state.status === 'ok' ? state.data.itens : [];
  const now = new Date();
  const desks = agents.filter((a) => a.id in PLACES).map((a) => deskOf(a, pending, now));
  const lines: number[] = [];
  for (let i = 80; i < FLOOR; i += 80) lines.push(i);
  const item = pending[0];

  async function decide(acao: 'aprovar' | 'recusar') {
    if (!item || busy) return;
    setBusy(true);
    setError(null);
    try {
      const resultado = await decideItem(item.id, { acao });
      const passo = acao === 'aprovar' ? stepOfResult(resultado) : null;
      setApproved(passo ? { id: item.id, titulo: item.titulo, passo } : null);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível registrar a sua decisão.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 min-[1100px]:flex-row min-[1100px]:items-start">
      <div className="min-w-0 flex-1 overflow-x-auto rounded-(--radius-control) border border-line bg-[#0d0b1a]">
        <svg viewBox="0 150 1600 880" className="block w-full min-w-[40rem]" role="group" aria-label="Escritório dos agentes">
          <polygon points={points([iso(0, 0), iso(FLOOR, 0), iso(FLOOR, FLOOR), iso(0, FLOOR)])} fill="#241d3f" />
          <polygon points={points([iso(0, 0), iso(FLOOR, 0), iso(FLOOR, 0, 170), iso(0, 0, 170)])} fill="#191430" />
          <polygon points={points([iso(0, 0), iso(0, FLOOR), iso(0, FLOOR, 170), iso(0, 0, 170)])} fill="#1f1938" />
          {lines.map((i) => (
            <g key={i} stroke="#2f2752">
              <line x1={iso(i, 0)[0]} y1={iso(i, 0)[1]} x2={iso(i, FLOOR)[0]} y2={iso(i, FLOOR)[1]} />
              <line x1={iso(0, i)[0]} y1={iso(0, i)[1]} x2={iso(FLOOR, i)[0]} y2={iso(FLOOR, i)[1]} />
            </g>
          ))}
          {/* As mesas do fundo primeiro, para as da frente ficarem por cima */}
          {[...desks]
            .sort((a, b) => PLACES[a.id][1] - PLACES[b.id][1])
            .map((desk) => (
              <DeskArt key={desk.id} desk={desk} selected={desk.id === selected} onOpen={() => onOpen(desk.id)} />
            ))}
        </svg>
      </div>

      <aside className="flex flex-col gap-3 rounded-(--radius-control) border border-line p-4 min-[1100px]:w-72" aria-label="Para aprovar" aria-busy={busy || state.status === 'loading'}>
        <h2 className="font-display text-[1.125rem] font-semibold">Pronto para aprovar</h2>
        {approved && (
          <div key={approved.id} role="status" className="flex flex-col items-start gap-2 pb-3 border-b border-line">
            <p className="text-[0.875rem] [overflow-wrap:anywhere]">Aprovado: {approved.titulo}</p>
            <NextStepBlock step={approved.passo} onArtDone={reload} />
          </div>
        )}
        {state.status === 'loading' && <p role="status" className="text-[0.875rem] text-muted">Carregando…</p>}
        {state.status === 'error' && (
          <div role="alert" className="flex flex-col items-start gap-2 text-[0.875rem] text-danger">
            <p>{state.message}</p>
            <button type="button" className={BTN_QUIET} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        )}
        {state.status === 'ok' && !item && <p className="text-[0.875rem] text-muted">Nada esperando você.</p>}
        {item && (
          <>
            <p className="text-[0.8125rem] text-muted">
              {item.agenteNome} · {item.tipoRotulo}
              {pending.length > 1 ? ` · 1 de ${pending.length}` : ''}
            </p>
            <p className="font-semibold [overflow-wrap:anywhere]">{item.titulo}</p>
            <p className="text-[0.875rem] [overflow-wrap:anywhere]">{item.resumo}</p>
            {error && (
              <p role="alert" className="text-[0.875rem] text-danger">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => decide('aprovar')}>
                Aprovar
              </button>
              <button type="button" className={BTN_QUIET} disabled={busy} onClick={() => decide('recusar')}>
                Recusar
              </button>
            </div>
          </>
        )}
        <Link href="/aprovacoes" className="text-[0.875rem] text-accent-text underline">
          Ver tudo em Aprovações
        </Link>
      </aside>
    </div>
  );
}
