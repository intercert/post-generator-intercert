'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { decideItem, type InboxResponse } from '@/app/aprovacoes/inbox-client';
import NextStepBlock from '@/app/aprovacoes/NextStepBlock';
import { BTN_PRIMARY, BTN_QUIET } from '@/app/_painel/estilos';
import { stepOfResult, type NextStep } from '@/lib/agents/next-step';
import { deskOf, type Desk } from '@/lib/agents/office';
import type { AgentId } from '@/lib/agents/roster';
import type { AgentCard } from '@/lib/agents/team-view';

const COLORS: Record<AgentId, string> = {
  estrategista: '#ff9a3d',
  redator: '#35d6a4',
  'diretor-de-arte': '#a98bff',
  'revisor-de-marca': '#ff6f91',
  'gerente-de-publicacao': '#ffd23d',
  analista: '#4fb6ff',
  'arquiteto-de-funil': '#c5e860'
};

/** Onde fica cada mesa no desenho (centro do tampo, em coordenadas do viewBox). */
const PLACES: Record<AgentId, readonly [number, number]> = {
  estrategista: [800, 390],
  redator: [490, 500],
  'diretor-de-arte': [1110, 500],
  'revisor-de-marca': [800, 630],
  'gerente-de-publicacao': [300, 690],
  analista: [1330, 660],
  'arquiteto-de-funil': [720, 885]
};

type Point = readonly [number, number];
const iso = (x: number, y: number, z = 0): Point => [800 + (x - y) * 0.866, 170 + (x + y) * 0.5 - z];
const points = (list: Point[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');

/** Um bloco em perspectiva isométrica: topo e as duas faces visíveis. */
function Box({ at: [x, y, z], size: [w, d, h], colors: [top, left, right] }: { at: [number, number, number]; size: [number, number, number]; colors: [string, string, string] }) {
  return (
    <>
      <polygon points={points([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)])} fill={top} />
      <polygon points={points([iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)])} fill={left} />
      <polygon points={points([iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)])} fill={right} />
    </>
  );
}

function DeskArt({ desk, selected, onOpen }: { desk: Desk; selected: boolean; onOpen: () => void }) {
  const [sx, sy] = PLACES[desk.id];
  const diff = (sx - 800) / 0.866;
  const sum = (sy - 170) * 2;
  const x = (sum + diff) / 2 - 55;
  const y = (sum - diff) / 2 - 55;
  const on = desk.estado !== 'parado';
  const color = on ? COLORS[desk.id] : '#9aa0b5';
  const [gx, gy] = iso(x + 55, y + 55);
  const [lx, ly] = iso(x + 55, y + 55, 150);
  const width = Math.max(desk.nome.length * 11, desk.frase.length * 8.8) + 46;
  const leg: [string, string, string] = ['#555555', '#333333', '#444444'];
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${desk.nome}: ${desk.frase}. Ver detalhes`}
      className="group cursor-pointer outline-none"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      {on && <ellipse cx={gx} cy={gy} rx={120} ry={68} fill={color} opacity={0.28} className="animate-pulse motion-reduce:animate-none" />}
      <Box at={[x, y, 36]} size={[110, 60, 10]} colors={['#c98f5a', '#8d5c35', '#a8713f']} />
      <Box at={[x + 6, y + 6, 0]} size={[10, 10, 36]} colors={leg} />
      <Box at={[x + 94, y + 44, 0]} size={[10, 10, 36]} colors={leg} />
      <Box at={[x + 30, y + 8, 46]} size={[50, 8, 36]} colors={['#222222', '#111111', '#1a1a1a']} />
      <polygon points={points([iso(x + 34, y + 16.5, 78), iso(x + 76, y + 16.5, 78), iso(x + 76, y + 16.5, 52), iso(x + 34, y + 16.5, 52)])} fill={on ? color : '#3a3a4a'} />
      <Box at={[x + 38, y + 78, 0]} size={[36, 32, 26]} colors={['#4a4368', '#2f2a46', '#3b3557']} />
      <Box at={[x + 42, y + 82, 26]} size={[28, 24, 40]} colors={[color, color, color]} />
      <Box at={[x + 46, y + 84, 66]} size={[20, 20, 20]} colors={['#f0c7a0', '#d8a57c', '#e6b68f']} />
      <Box at={[x + 46, y + 84, 86]} size={[20, 20, 6]} colors={['#3a2a22', '#2b1f19', '#33251e']} />
      <rect x={lx - width / 2} y={ly - 46} width={width} height={58} rx={12} fill="#141127" stroke={color} strokeWidth={selected ? 4 : 2} className="group-hover:stroke-[4] group-focus-visible:stroke-[5]" />
      <circle cx={lx - width / 2 + 18} cy={ly - 27} r={6} fill={on ? color : '#555555'} />
      <text x={lx - width / 2 + 32} y={ly - 21} fontSize={19} fontWeight={700} fill="#ffffff">
        {desk.nome}
      </text>
      <text x={lx - width / 2 + 32} y={ly + 1} fontSize={16} fill="#c3bfd6">
        {desk.frase}
      </text>
    </g>
  );
}

const FLOOR = 900;

/** A agência vista de cima: cada agente na sua mesa e, ao lado, o que espera a decisão do dono. */
export default function OfficeView({ agents, selected, onOpen }: { agents: AgentCard[]; selected: string | null; onOpen: (id: AgentId) => void }) {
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
