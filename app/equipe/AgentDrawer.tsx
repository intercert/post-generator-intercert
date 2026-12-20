'use client';

import { useUsdRate } from '@/lib/money/use-rate';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { BTN_QUIET, PN_DRAWER, PN_DRAWER_CHART, PN_DRAWER_CLOSE, PN_DRAWER_HEAD, PN_EYEBROW, PN_STAT, PN_STAT_B, PN_STAT_DD, PN_STAT_DT, PN_STAT_SMALL, PN_STATS } from '@/app/_painel/estilos';
import { LineChart } from '@/components/painel/charts';
import { formatLastActivity, formatMicroUsd, formatRefusal, formatWhen, plural } from '@/lib/agents/team-format';
import { AUTONOMY_LABEL, TASK_STATE_LABEL } from '@/lib/agents/task-types';
import type { AgentDetail } from '@/lib/agents/team-view';
import { formatUsd, type UsageDay, type UsagePeriod } from '@/lib/ai/usage-view';
import { formatInt } from '@/lib/format-number';

/** Texto de apoio da gaveta. */
const SUB = 'text-[0.8125rem] text-muted';
const H3 = 'mb-2 font-mono text-[0.75rem] font-medium tracking-[0.06em] text-muted uppercase';
const LIST = 'flex flex-col';
const LIST_ITEM = 'flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-line py-2 last:border-b-0';
const LIST_TITLE = 'flex-[1_1_100%] text-[0.875rem] [overflow-wrap:anywhere]';
const TASK_STATE =
  'text-[0.75rem] font-semibold data-[state=aguardando_aprovacao]:text-warn-text data-[state=aprovada]:text-ok data-[state=falhou]:text-danger data-[state=recusada]:text-danger';

/** "03/12" a partir de "2026-12-03". */
const shortDay = (day: string): string => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function DayChart({ days }: { days: readonly UsageDay[] }) {
  if (days.length < 2) return null;
  // Cinco datas igualmente espaçadas no eixo, como na tela Custos
  const picks = Array.from({ length: 5 }, (_, i) => days[Math.round((i * (days.length - 1)) / 4)]);
  const total = days.reduce((sum, d) => sum + d.costUsd, 0);
  return (
    <LineChart
      id="equipe-dia"
      compact={false}
      series={days.map((d) => d.costUsd)}
      labels={picks.map((d) => shortDay(d.day))}
      ariaLabel={`Custo estimado por dia, de ${shortDay(days[0].day)} a ${shortDay(days[days.length - 1].day)}, no total ${formatUsd(total)}`}
    />
  );
}

/** Gaveta com o detalhe de um agente. Somente leitura: a autonomia se muda em Aprovações. */
export default function AgentDrawer({ id, period, onClose }: { id: string; period: UsagePeriod; onClose: () => void }) {
  useUsdRate();
  const { state, reload } = useAccountData<AgentDetail>(`/api/agentes/equipe/${id}?periodo=${period}`);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const head = (name: string) => (
    <div className={PN_DRAWER_HEAD}>
      <h2 className="font-display text-[1.375rem] font-semibold tracking-[-0.02em]">{name}</h2>
      <button ref={closeRef} type="button" className={PN_DRAWER_CLOSE} onClick={onClose} aria-label="Fechar o detalhe">
        ×
      </button>
    </div>
  );

  if (state.status !== 'ok') {
    return (
      <aside data-drawer className={PN_DRAWER} role="dialog" aria-label="Detalhe do agente">
        {head('Agente')}
        {state.status === 'loading' ? (
          <p className={SUB} aria-busy="true">
            Carregando o detalhe…
          </p>
        ) : (
          <div role="alert" className="flex flex-col items-start gap-2.5 text-danger">
            <p>{state.message}</p>
            <button type="button" className={BTN_QUIET} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        )}
      </aside>
    );
  }

  const d = state.data;
  const a = d.agent;
  const now = new Date();
  return (
    <aside data-drawer className={PN_DRAWER} role="dialog" aria-label={`Detalhe: ${a.nome}`}>
      {head(a.nome)}
      <p className="text-[0.9375rem] text-ink">{a.descricao}</p>

      <dl className={PN_STATS}>
        <div className={PN_STAT}>
          <dt className={PN_STAT_DT}>Custo</dt>
          <dd className={`${PN_STAT_DD}${a.costMicroUsd === null ? ' text-muted italic' : ''}`}>{formatMicroUsd(a.costMicroUsd)}</dd>
        </div>
        <div className={PN_STAT}>
          <dt className={PN_STAT_DT}>Chamadas de IA</dt>
          <dd className={PN_STAT_DD}>
            {formatInt(a.calls)}{' '}
            {a.failures > 0 ? (
              <small className={PN_STAT_SMALL}>
                <b className={PN_STAT_B}>{plural(a.failures, 'falha', 'falhas')}</b>
              </small>
            ) : null}
          </dd>
        </div>
        <div className={PN_STAT}>
          <dt className={PN_STAT_DT}>Aprovadas</dt>
          <dd className={PN_STAT_DD}>{formatInt(a.approved)}</dd>
        </div>
        <div className={PN_STAT}>
          <dt className={PN_STAT_DT}>Recusadas</dt>
          <dd className={PN_STAT_DD}>
            {formatInt(a.refused)} <small className={PN_STAT_SMALL}>{formatRefusal(a.refusalRate)}</small>
          </dd>
        </div>
      </dl>

      {a.suggestions ? (
        <p className={SUB}>
          Sugeriu {plural(a.suggestions.sugeridas, 'post', 'posts')}: {formatInt(a.suggestions.aprovadas)} aprovados, {formatInt(a.suggestions.recusadas)} recusados e {formatInt(a.suggestions.aguardando)} esperando você.
        </p>
      ) : null}

      <section className={PN_DRAWER_CHART} aria-label="Custo por dia">
        <span className={PN_EYEBROW}>Custo estimado por dia</span>
        {a.costMicroUsd === null ? <p className={SUB}>Sem dado de custo neste período.</p> : <DayChart days={d.costByDay} />}
      </section>

      <section aria-label="Tarefas recentes">
        <h3 className={H3}>Tarefas recentes</h3>
        {d.recentTasks.length === 0 ? (
          <p className={SUB}>Nenhuma tarefa neste período.</p>
        ) : (
          <ul className={LIST}>
            {d.recentTasks.map((t) => (
              <li key={t.id} className={LIST_ITEM}>
                <span className={LIST_TITLE}>{t.titulo}</span>
                <span className={TASK_STATE} data-state={t.estado}>
                  {TASK_STATE_LABEL[t.estado]}
                </span>
                <span className={SUB}>{formatWhen(t.createdAt)}</span>
                {t.nota ? <span className="flex-[1_1_100%] text-[0.8125rem] text-muted [overflow-wrap:anywhere]">{t.nota}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Erros recentes">
        <h3 className={H3}>Erros recentes</h3>
        {d.recentErrors.length === 0 ? (
          <p className={SUB}>Nenhum erro neste período.</p>
        ) : (
          <ul className={LIST}>
            {d.recentErrors.map((e, i) => (
              <li key={`${e.at}-${i}`} className={LIST_ITEM}>
                <span className={LIST_TITLE}>{e.mensagem}</span>
                <span className={SUB}>{formatWhen(e.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Autonomia">
        <h3 className={H3}>Autonomia</h3>
        <p className="mb-1 font-semibold">{AUTONOMY_LABEL[a.autonomia]}</p>
        <p className={SUB}>
          {a.rodaSozinho ? 'Roda sozinho quando cabe.' : 'Só roda quando você pede.'} Posts e pautas sempre esperam a sua decisão.
        </p>
        <p className={SUB}>
          Última atividade: {formatLastActivity(a.lastActivityAt, now)}. Para mudar o nível, use{' '}
          <Link href="/aprovacoes" className="text-accent-text">
            Aprovações
          </Link>
          .
        </p>
      </section>
    </aside>
  );
}
