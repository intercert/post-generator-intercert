'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useUsdRate } from '@/hooks/use-rate';
import RateNote from '@/components/ui/RateNote';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import {
  BTN_PRIMARY,
  BTN_QUIET_OPEN,
  CARD_GRID,
  PN_BAR,
  PN_BAR_START,
  PN_CARD_BASE,
  PN_EMPTY,
  PN_EMPTY_ACTIONS,
  PN_EMPTY_H2,
  PN_EMPTY_P,
  PN_EYEBROW,
  PN_GRID,
  PN_KPI,
  PN_NOTE,
  PN_NUM,
  PN_NUM_MD,
  PN_NUM_NODATA,
  PN_PAGE,
  PN_TAB,
  PN_TABS,
  PN_WITH_DRAWER,
  SPAN_3,
  SPAN_4
} from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import Underline from '@/components/ui/Underline';
import { agentInfo } from '@/lib/agents/roster';
import { formatLastActivity, formatMicroUsd, formatRefusal, plural } from '@/lib/agents/team-format';
import type { AgentCard, TeamView as TeamData } from '@/lib/agents/team-view';
import { USAGE_PERIODS, type UsagePeriod } from '@/lib/ai/usage-view';
import { formatInt } from '@/lib/format-number';
import AgentDrawer from './AgentDrawer';
import OfficeView from './OfficeView';

export const PERIOD_LABELS: Record<UsagePeriod, string> = { '7d': '7 dias', '30d': '30 dias', '90d': '90 dias' };

/** Texto de apoio (sob os números, nos cartões e na gaveta). */
const SUB = 'text-[0.8125rem] text-muted';
const STAT_DT = 'mb-0.5 font-mono text-[0.6875rem] tracking-[0.06em] text-muted uppercase';
const STAT_DD = 'font-mono text-[1.0625rem] tabular-nums';
const BADGE =
  'flex-none rounded-full border border-line px-2.5 py-[3px] text-[0.75rem] font-semibold data-[tone=on]:border-ok data-[tone=on]:bg-ok-wash data-[tone=on]:text-ok data-[tone=soon]:bg-surface-high data-[tone=soon]:text-muted';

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

function Empty() {
  return (
    <div className={PN_EMPTY}>
      <h2 className={PN_EMPTY_H2}>Os agentes ainda não trabalharam</h2>
      <p className={PN_EMPTY_P}>Quando você gerar um post, pedir uma pauta ou mandar um pedido à agência, cada agente passa a mostrar aqui o que fez, quanto custou e quanto você o aprova.</p>
    </div>
  );
}

function Summary({ team }: { team: TeamData }) {
  const priciest = team.mostExpensive ? agentInfo(team.mostExpensive.agent).nome : null;
  return (
    <Sentence>
      A equipe custou <Hot>{formatMicroUsd(team.totals.costMicroUsd)}</Hot> em {PERIOD_LABELS[team.period]}
      {priciest ? (
        <>
          , e <Underline>{priciest.toLowerCase()} foi quem mais pesou</Underline>
        </>
      ) : null}
      .
    </Sentence>
  );
}

function Totals({ team, now }: { team: TeamData; now: Date }) {
  const t = team.totals;
  const refused = team.mostRefused ? agentInfo(team.mostRefused.agent).nome : null;
  return (
    <section className={PN_GRID} aria-label="Totais da equipe">
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Tarefas da equipe">
        <Eyebrow>Tarefas</Eyebrow>
        <p className={PN_NUM}>{formatInt(t.tasksTotal)}</p>
        <span className={SUB}>
          {formatInt(t.approved)} aprovadas, {formatInt(t.refused)} recusadas
        </span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Custo da equipe">
        <Eyebrow>Custo estimado</Eyebrow>
        <p className={t.costMicroUsd === null ? PN_NUM_NODATA : PN_NUM}>{formatMicroUsd(t.costMicroUsd)}</p>
        <span className={SUB}>
          {plural(t.calls, 'chamada de IA', 'chamadas de IA')}, {plural(t.failures, 'falha', 'falhas')}
        </span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Taxa de recusa da equipe">
        <Eyebrow>Taxa de recusa</Eyebrow>
        <p className={t.refusalRate === null ? PN_NUM_NODATA : PN_NUM}>{formatRefusal(t.refusalRate)}</p>
        <span className={SUB}>{refused ? `Mais recusado: ${refused}` : `${plural(t.decided, 'decisão sua', 'decisões suas')} no período`}</span>
      </Card>
      <Card className={`${SPAN_3} ${PN_KPI}`} label="Última atividade da equipe">
        <Eyebrow>Última atividade</Eyebrow>
        <p className={PN_NUM_MD}>{formatLastActivity(t.lastActivityAt, now)}</p>
        <span className={SUB}>Qualquer agente</span>
      </Card>
    </section>
  );
}

function AgentCardView({ agent, now, selected, onOpen }: { agent: AgentCard; now: Date; selected: boolean; onOpen: () => void }) {
  const soon = agent.situacao === 'em-breve';
  return (
    <article
      className={`${PN_CARD_BASE} gap-3.5 p-6 ${selected ? 'border-accent-text' : 'border-line'}${soon ? ' border-dashed opacity-60' : ''}`}
      aria-label={agent.nome}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="mb-0.5 font-display text-[1.25rem] font-semibold tracking-[-0.02em]">{agent.nome}</h2>
          <span className={PN_EYEBROW}>{agent.papel}</span>
        </div>
        <span className={BADGE} data-tone={soon ? 'soon' : 'on'}>
          {soon ? 'Em breve' : 'Ativo'}
        </span>
      </header>
      <p className="text-[0.9375rem] text-ink">{agent.descricao}</p>
      {soon ? (
        <p className={SUB}>Ainda não trabalha: entra na equipe numa próxima versão.</p>
      ) : (
        <>
          <dl className="grid grid-cols-[1fr_1fr] gap-x-4 gap-y-3">
            <div>
              <dt className={STAT_DT}>Tarefas</dt>
              <dd className={STAT_DD}>{formatInt(agent.tasksTotal)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Custo</dt>
              <dd className={`${STAT_DD}${agent.costMicroUsd === null ? ' text-muted italic' : ''}`}>{formatMicroUsd(agent.costMicroUsd)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Recusa</dt>
              <dd className={`${STAT_DD}${agent.refusalRate === null ? ' text-muted italic' : ''}`}>{formatRefusal(agent.refusalRate)}</dd>
            </div>
            <div>
              <dt className={STAT_DT}>Última atividade</dt>
              <dd className="text-[0.9375rem] tabular-nums [font-family:inherit]">{formatLastActivity(agent.lastActivityAt, now)}</dd>
            </div>
          </dl>
          <button type="button" className={BTN_QUIET_OPEN} onClick={onOpen} aria-haspopup="dialog" aria-label={`Ver detalhes: ${agent.nome}`}>
            Ver detalhes
          </button>
        </>
      )}
    </article>
  );
}
