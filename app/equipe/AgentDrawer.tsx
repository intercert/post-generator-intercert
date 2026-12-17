'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { LineChart } from '@/components/painel/charts';
import { formatLastActivity, formatMicroUsd, formatRefusal, formatWhen, plural } from '@/lib/agents/team-format';
import { AUTONOMY_LABEL, TASK_STATE_LABEL } from '@/lib/agents/task-types';
import type { AgentDetail } from '@/lib/agents/team-view';
import { formatUsd, type UsageDay, type UsagePeriod } from '@/lib/ai/usage-view';
import { formatInt } from '@/lib/format-number';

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
    <div className="pn-drawer-head">
      <h2 className="eq-drawer-title">{name}</h2>
      <button ref={closeRef} type="button" className="pn-drawer-close" onClick={onClose} aria-label="Fechar o detalhe">
        ×
      </button>
    </div>
  );

  if (state.status !== 'ok') {
    return (
      <aside className="pn-drawer" role="dialog" aria-label="Detalhe do agente">
        {head('Agente')}
        {state.status === 'loading' ? (
          <p className="eq-sub" aria-busy="true">
            Carregando o detalhe…
          </p>
        ) : (
          <div role="alert" className="eq-drawer-error">
            <p>{state.message}</p>
            <button type="button" className="btn btn-quiet" onClick={reload}>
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
    <aside className="pn-drawer" role="dialog" aria-label={`Detalhe: ${a.nome}`}>
      {head(a.nome)}
      <p className="eq-desc">{a.descricao}</p>

      <dl className="pn-stats eq-drawer-stats">
        <div className="pn-stat">
          <dt>Custo</dt>
          <dd className={a.costMicroUsd === null ? 'eq-nodata' : undefined}>{formatMicroUsd(a.costMicroUsd)}</dd>
        </div>
        <div className="pn-stat">
          <dt>Chamadas de IA</dt>
          <dd>
            {formatInt(a.calls)} {a.failures > 0 ? <small><b>{plural(a.failures, 'falha', 'falhas')}</b></small> : null}
          </dd>
        </div>
        <div className="pn-stat">
          <dt>Aprovadas</dt>
          <dd>{formatInt(a.approved)}</dd>
        </div>
        <div className="pn-stat">
          <dt>Recusadas</dt>
          <dd>
            {formatInt(a.refused)} <small>{formatRefusal(a.refusalRate)}</small>
          </dd>
        </div>
      </dl>

      {a.suggestions ? (
        <p className="eq-sub">
          Sugeriu {plural(a.suggestions.sugeridas, 'post', 'posts')}: {formatInt(a.suggestions.aprovadas)} aprovados, {formatInt(a.suggestions.recusadas)} recusados e {formatInt(a.suggestions.aguardando)} esperando você.
        </p>
      ) : null}

      <section className="pn-stat pn-drawer-chart" aria-label="Custo por dia">
        <span className="pn-eyebrow">Custo estimado por dia</span>
        {a.costMicroUsd === null ? <p className="eq-sub">Sem dado de custo neste período.</p> : <DayChart days={d.costByDay} />}
      </section>

      <section aria-label="Tarefas recentes">
        <h3 className="eq-h3">Tarefas recentes</h3>
        {d.recentTasks.length === 0 ? (
          <p className="eq-sub">Nenhuma tarefa neste período.</p>
        ) : (
          <ul className="eq-list">
            {d.recentTasks.map((t) => (
              <li key={t.id}>
                <span className="eq-list-title">{t.titulo}</span>
                <span className="eq-state" data-state={t.estado}>
                  {TASK_STATE_LABEL[t.estado]}
                </span>
                <span className="eq-sub">{formatWhen(t.createdAt)}</span>
                {t.nota ? <span className="eq-note">{t.nota}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Erros recentes">
        <h3 className="eq-h3">Erros recentes</h3>
        {d.recentErrors.length === 0 ? (
          <p className="eq-sub">Nenhum erro neste período.</p>
        ) : (
          <ul className="eq-list">
            {d.recentErrors.map((e, i) => (
              <li key={`${e.at}-${i}`}>
                <span className="eq-list-title">{e.mensagem}</span>
                <span className="eq-sub">{formatWhen(e.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Autonomia" className="eq-auto">
        <h3 className="eq-h3">Autonomia</h3>
        <p className="eq-auto-level">{AUTONOMY_LABEL[a.autonomia]}</p>
        <p className="eq-sub">
          {a.rodaSozinho ? 'Roda sozinho quando cabe.' : 'Só roda quando você pede.'} Posts e pautas sempre esperam a sua decisão.
        </p>
        <p className="eq-sub">
          Última atividade: {formatLastActivity(a.lastActivityAt, now)}. Para mudar o nível, use <Link href="/aprovacoes">Aprovações</Link>.
        </p>
      </section>
    </aside>
  );
}
