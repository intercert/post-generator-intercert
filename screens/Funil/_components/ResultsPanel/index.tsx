'use client';

import Link from 'next/link';
import { RESULT_METRICS, RESULT_METRIC_LABEL, type StageResult } from '@/lib/agents/funnel-results-types';
import { flowLine, metricCoverage, metricValue, NO_DATA_LABEL } from '@/lib/agents/funnel-results-view';
import { FUNNEL_STAGE_LABEL } from '@/lib/agents/funnel-types';
import { LEAD_STAGES, LEAD_STAGE_LABEL } from '@/lib/leads/lead-types';
import { btn, EYEBROW } from '@/styles/agencia';
import { useMeasure } from '@/screens/Funil/_components/FunnelMeasure';
import { BANNER_TEXT, BANNER_TONE, CARD, HINT, SKELETON_BAR } from '@/screens/Funil/ui';
import '../../medicao.css';
import type { BlockProps, LeadsProps } from './types';

/** Os números de um bloco (etapa ou total): contagens, as seis métricas e a leitura em palavras. */
function Block({ block, title, hint, index }: BlockProps) {
  const rate = block.taxaDeInteracao === null ? NO_DATA_LABEL : `${block.taxaDeInteracao.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  return (
    <section className="fm-block" data-total={index === undefined} style={index === undefined ? undefined : { ['--fm-step' as string]: index }} aria-label={`Resultados: ${title}`}>
      <header>
        <h4>{title}</h4>
        {hint && <p className={HINT}>{hint}</p>}
      </header>
      <p className="fm-flow">{flowLine(block.pecas)}</p>
      <dl className="fm-metrics">
        {RESULT_METRICS.map((metric) => {
          const sum = block.metricas[metric];
          const none = sum.total === null;
          const coverage = metricCoverage(sum);
          return (
            <div key={metric}>
              <dt>{RESULT_METRIC_LABEL[metric]}</dt>
              <dd data-empty={none}>
                {metricValue(sum)}
                {coverage && !none && <span className="fm-cover"> {coverage}</span>}
              </dd>
            </div>
          );
        })}
        <div>
          <dt>Taxa de interação</dt>
          <dd data-empty={block.taxaDeInteracao === null}>{rate}</dd>
        </div>
      </dl>
      <p className="fm-read">{block.leitura}</p>
    </section>
  );
}

function Leads({ leads, funnelId }: LeadsProps) {
  return (
    <section className="fm-block fm-leads" aria-label="Resultados: leads do funil">
      <header>
        <h4>Leads do funil</h4>
        <Link className={btn('quiet', 'sm')} href={`/leads?funil=${encodeURIComponent(funnelId)}`}>
          Abrir em Leads
        </Link>
      </header>
      {leads.semDado ? (
        <p className="fm-read">
          <strong>{NO_DATA_LABEL}. </strong>
          {leads.leitura}
        </p>
      ) : (
        <>
          <dl className="fm-metrics">
            {LEAD_STAGES.map((s) => (
              <div key={s}>
                <dt>{LEAD_STAGE_LABEL[s]}</dt>
                <dd>{leads.porEstagio[s].toLocaleString('pt-BR')}</dd>
              </div>
            ))}
            <div>
              <dt>Taxa de fechamento</dt>
              <dd data-empty={leads.taxaDeFechamento === null}>{leads.taxaDeFechamento === null ? NO_DATA_LABEL : `${leads.taxaDeFechamento}%`}</dd>
            </div>
          </dl>
          <p className="fm-read">{leads.leitura}</p>
        </>
      )}
    </section>
  );
}

/** O painel "Resultados": uma faixa por etapa e o total, os leads e, quando falta, a explicação da permissão de insights. */
export default function ResultsPanel() {
  const m = useMeasure();
  if (!m) return null;
  const r = m.results;
  return (
    <section className={`${CARD} fm-panel`} aria-labelledby="fm-title" aria-busy={m.loading}>
      <div className="fm-head">
        <div>
          <span className={EYEBROW}>Medição</span>
          <h3 id="fm-title">Resultados</h3>
          <p className={HINT}>Ligue cada peça do Instagram ao post que nasceu dela e os números do post aparecem na etapa. Só contam posts publicados pelo painel; o que a Meta não devolve fica como &ldquo;{NO_DATA_LABEL}&rdquo;.</p>
        </div>
        <button type="button" className={btn('quiet', 'sm')} disabled={m.loading} onClick={m.reload}>
          {m.loading ? 'Atualizando…' : 'Atualizar'}
        </button>
      </div>

      {m.error && (
        <div className={BANNER_TONE.erro} role="alert">
          <p className={BANNER_TEXT}>{m.error}</p>
          <button type="button" className={btn('quiet', 'sm')} onClick={m.reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {m.loading && !r && (
        <div className="flex flex-col gap-3" role="status" aria-label="Lendo os resultados">
          <i className={SKELETON_BAR} />
          <i className={`${SKELETON_BAR} w-[70%]`} />
          <i className={`${SKELETON_BAR} w-[45%]`} />
        </div>
      )}

      {r && (
        <>
          {r.explicacaoPermissao && (
            <div className={BANNER_TONE.espera} role="status">
              <p className={BANNER_TEXT}>
                <strong>Por que há &ldquo;{NO_DATA_LABEL}&rdquo;: </strong>
                {r.explicacaoPermissao}
              </p>
            </div>
          )}
          <div className="fm-stages">
            {r.etapas.map((s: StageResult, i) => (
              <Block key={s.etapa} block={s} title={FUNNEL_STAGE_LABEL[s.etapa]} index={i} />
            ))}
          </div>
          <Block block={r.total} title="O funil todo" hint="Todas as etapas somadas." />
          <Leads leads={r.leads} funnelId={r.funilId} />
        </>
      )}
    </section>
  );
}
