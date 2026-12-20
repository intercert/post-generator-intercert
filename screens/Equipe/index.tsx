'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useUsdRate } from '@/hooks/use-rate';
import RateNote from '@/components/ui/RateNote';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import {
  BTN_PRIMARY,
  CARD_GRID,
  PN_BAR,
  PN_BAR_START,
  PN_EMPTY,
  PN_EMPTY_ACTIONS,
  PN_EMPTY_H2,
  PN_EMPTY_P,
  PN_GRID,
  PN_NOTE,
  PN_PAGE,
  PN_TAB,
  PN_TABS,
  PN_WITH_DRAWER,
  SPAN_4
} from '@/styles/painel';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import type { TeamView as TeamData } from '@/lib/agents/team-view';
import { USAGE_PERIODS, type UsagePeriod } from '@/lib/ai/usage-view';
import AgentCardView from './_components/AgentCardView';
import AgentDrawer from './_components/AgentDrawer';
import Empty from './_components/Empty';
import OfficeView from './_components/OfficeView';
import Summary from './_components/Summary';
import Totals from './_components/Totals';
import { PERIOD_LABELS } from './period';

/** A sala da agência: cada agente com o que fez, quanto custou e quanto o dono o aprova ou recusa. */
export default function TeamView() {
  useUsdRate();
  const [period, setPeriod] = useState<UsagePeriod>('30d');
  const [openId, setOpenId] = useState<string | null>(null);
  // Sem escolha: o escritório em tela larga e a lista no celular, onde o desenho fica pequeno demais
  const [view, setView] = useState<'escritorio' | 'lista' | null>(null);
  const { state, reload } = useAccountData<TeamData>(`/api/agentes/equipe?periodo=${period}`);

  const bar = (
    <section className={PN_BAR} aria-label="Período">
      <div className={PN_BAR_START}>
        <div className={PN_TABS} role="tablist" aria-label="Período de análise">
          {USAGE_PERIODS.map((p) => (
            <button key={p} type="button" role="tab" className={PN_TAB} aria-selected={p === period} onClick={() => setPeriod(p)}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <span className={PN_NOTE}>Custos estimados pela tabela de preços do painel, não a fatura dos provedores.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/equipe" />
        {bar}
        <section className={PN_GRID} aria-busy="true" aria-label="Carregando a equipe">
          <SkeletonCard className={SPAN_4} />
          <SkeletonCard className={SPAN_4} />
          <SkeletonCard className={SPAN_4} />
        </section>
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/equipe" />
        {bar}
        <div className={PN_EMPTY} role="alert">
          <h2 className={PN_EMPTY_H2}>Não foi possível ler a equipe</h2>
          <p className={PN_EMPTY_P}>{state.message}</p>
          <div className={PN_EMPTY_ACTIONS}>
            <button type="button" className={BTN_PRIMARY} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        </div>
      </main>
    );
  }

  const team = state.data;
  const worked = team.totals.calls > 0 || team.totals.tasksTotal > 0 || team.agents.some((a) => a.suggestions !== null && a.suggestions.sugeridas > 0);
  const now = new Date();
  return (
    <main className={`${PN_PAGE}${openId ? ` ${PN_WITH_DRAWER}` : ''}`}>
      <PageHeader href="/equipe" />
      {bar}
      <div className={`${PN_TABS} self-start`} role="tablist" aria-label="Como ver a equipe">
        {(['escritorio', 'lista'] as const).map((v) => (
          <button key={v} type="button" role="tab" className={PN_TAB} aria-selected={(view ?? 'escritorio') === v} onClick={() => setView(v)}>
            {v === 'escritorio' ? 'Escritório' : 'Lista'}
          </button>
        ))}
      </div>
      {view !== 'lista' && (
        <div className={view === null ? 'max-[699px]:hidden' : undefined}>
          <OfficeView agents={team.agents} selected={openId} onOpen={setOpenId} />
        </div>
      )}
      {view !== 'escritorio' && (
        <div className={`flex flex-col gap-4${view === null ? ' min-[700px]:hidden' : ''}`}>
      {worked ? <Summary team={team} /> : <Sentence>Os agentes ainda não trabalharam</Sentence>}
      {worked && <RateNote />}
      {worked ? <Totals team={team} now={now} /> : <Empty />}
      <section className={CARD_GRID} aria-label="Os agentes">
        {team.agents.map((agent) => (
          <AgentCardView key={agent.id} agent={agent} now={now} selected={agent.id === openId} onOpen={() => setOpenId(agent.id)} />
        ))}
      </section>
        </div>
      )}
      {openId ? <AgentDrawer key={`${openId}-${period}`} id={openId} period={period} onClose={() => setOpenId(null)} /> : null}
    </main>
  );
}
