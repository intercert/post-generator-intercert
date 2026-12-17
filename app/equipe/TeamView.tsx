'use client';

import './equipe.css';
import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { Card, Eyebrow, Hot, Sentence, SkeletonCard, Underline } from '@/components/painel/ui';
import { agentInfo } from '@/lib/agents/roster';
import { formatLastActivity, formatMicroUsd, formatRefusal, plural } from '@/lib/agents/team-format';
import type { AgentCard, TeamView as TeamData } from '@/lib/agents/team-view';
import { USAGE_PERIODS, type UsagePeriod } from '@/lib/ai/usage-view';
import { formatInt } from '@/lib/format-number';
import AgentDrawer from './AgentDrawer';

export const PERIOD_LABELS: Record<UsagePeriod, string> = { '7d': '7 dias', '30d': '30 dias', '90d': '90 dias' };

/** A sala da agência: cada agente com o que fez, quanto custou e quanto o dono o aprova ou recusa. */
export default function TeamView() {
  const [period, setPeriod] = useState<UsagePeriod>('30d');
  const [openId, setOpenId] = useState<string | null>(null);
  const { state, reload } = useAccountData<TeamData>(`/api/agentes/equipe?periodo=${period}`);

  const bar = (
    <section className="pn-bar" aria-label="Período">
      <div className="pn-bar-start">
        <div className="pn-tabs" role="tablist" aria-label="Período de análise">
          {USAGE_PERIODS.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={p === period} onClick={() => setPeriod(p)}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <span className="pn-note">Custos estimados pela tabela de preços do painel, não a fatura dos provedores.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className="pn-page">
        {bar}
        <section className="pn-grid" aria-busy="true" aria-label="Carregando a equipe">
          <SkeletonCard className="pn-span-4" />
          <SkeletonCard className="pn-span-4" />
          <SkeletonCard className="pn-span-4" />
        </section>
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className="pn-page">
        {bar}
        <div className="pn-empty" role="alert">
          <h2>Não foi possível ler a equipe</h2>
          <p>{state.message}</p>
          <div className="pn-empty-actions">
            <button type="button" className="btn btn-primary" onClick={reload}>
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
    <main className={`pn-page${openId ? ' pn-with-drawer' : ''}`}>
      {bar}
      {worked ? <Summary team={team} /> : <Sentence>Os agentes ainda não trabalharam</Sentence>}
      {worked ? <Totals team={team} now={now} /> : <Empty />}
      <section className="eq-grid" aria-label="Os agentes">
        {team.agents.map((agent) => (
          <AgentCardView key={agent.id} agent={agent} now={now} selected={agent.id === openId} onOpen={() => setOpenId(agent.id)} />
        ))}
      </section>
      {openId ? <AgentDrawer key={`${openId}-${period}`} id={openId} period={period} onClose={() => setOpenId(null)} /> : null}
    </main>
  );
}

function Empty() {
  return (
    <div className="pn-empty">
      <h2>Os agentes ainda não trabalharam</h2>
      <p>Quando você gerar um post, pedir uma pauta ou mandar um pedido à agência, cada agente passa a mostrar aqui o que fez, quanto custou e quanto você o aprova.</p>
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
    <section className="pn-grid" aria-label="Totais da equipe">
      <Card className="pn-span-3 pn-kpi" label="Tarefas da equipe">
        <Eyebrow>Tarefas</Eyebrow>
        <p className="pn-num">{formatInt(t.tasksTotal)}</p>
        <span className="eq-sub">
          {formatInt(t.approved)} aprovadas, {formatInt(t.refused)} recusadas
        </span>
      </Card>
      <Card className="pn-span-3 pn-kpi" label="Custo da equipe">
        <Eyebrow>Custo estimado</Eyebrow>
        <p className={`pn-num${t.costMicroUsd === null ? ' eq-nodata' : ''}`}>{formatMicroUsd(t.costMicroUsd)}</p>
        <span className="eq-sub">
          {plural(t.calls, 'chamada de IA', 'chamadas de IA')}, {plural(t.failures, 'falha', 'falhas')}
        </span>
      </Card>
      <Card className="pn-span-3 pn-kpi" label="Taxa de recusa da equipe">
        <Eyebrow>Taxa de recusa</Eyebrow>
        <p className={`pn-num${t.refusalRate === null ? ' eq-nodata' : ''}`}>{formatRefusal(t.refusalRate)}</p>
        <span className="eq-sub">{refused ? `Mais recusado: ${refused}` : `${plural(t.decided, 'decisão sua', 'decisões suas')} no período`}</span>
      </Card>
      <Card className="pn-span-3 pn-kpi" label="Última atividade da equipe">
        <Eyebrow>Última atividade</Eyebrow>
        <p className="pn-num pn-num-md">{formatLastActivity(t.lastActivityAt, now)}</p>
        <span className="eq-sub">Qualquer agente</span>
      </Card>
    </section>
  );
}

function AgentCardView({ agent, now, selected, onOpen }: { agent: AgentCard; now: Date; selected: boolean; onOpen: () => void }) {
  const soon = agent.situacao === 'em-breve';
  return (
    <article className={`pn-card eq-card${soon ? ' eq-soon' : ''}${selected ? ' eq-selected' : ''}`} aria-label={agent.nome}>
      <header className="eq-head">
        <div>
          <h2 className="eq-name">{agent.nome}</h2>
          <span className="pn-eyebrow">{agent.papel}</span>
        </div>
        <span className="eq-badge" data-tone={soon ? 'soon' : 'on'}>
          {soon ? 'Em breve' : 'Ativo'}
        </span>
      </header>
      <p className="eq-desc">{agent.descricao}</p>
      {soon ? (
        <p className="eq-sub">Ainda não trabalha: entra na equipe numa próxima versão.</p>
      ) : (
        <>
          <dl className="eq-stats">
            <div>
              <dt>Tarefas</dt>
              <dd>{formatInt(agent.tasksTotal)}</dd>
            </div>
            <div>
              <dt>Custo</dt>
              <dd className={agent.costMicroUsd === null ? 'eq-nodata' : undefined}>{formatMicroUsd(agent.costMicroUsd)}</dd>
            </div>
            <div>
              <dt>Recusa</dt>
              <dd className={agent.refusalRate === null ? 'eq-nodata' : undefined}>{formatRefusal(agent.refusalRate)}</dd>
            </div>
            <div>
              <dt>Última atividade</dt>
              <dd className="eq-when">{formatLastActivity(agent.lastActivityAt, now)}</dd>
            </div>
          </dl>
          <button type="button" className="btn btn-quiet eq-open" onClick={onOpen} aria-haspopup="dialog" aria-label={`Ver detalhes: ${agent.nome}`}>
            Ver detalhes
          </button>
        </>
      )}
    </article>
  );
}
