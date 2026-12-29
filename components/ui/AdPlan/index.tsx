'use client';

import { useEffect, useState } from 'react';
import SalesPath from '@/components/ui/SalesPath';
import { CARD, HINT, btn } from '@/styles/agencia';
import { analyzeAds, editAdPlan, getAdPlan } from '@/lib/ad-plan/client';
import { formatDate } from '@/lib/strategy/view';
import type { AdPlanEdit, AdPlanView } from '@/lib/ad-plan/types';
import PlanView from './PlanView';
import type { AdPlanProps } from './types';

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível falar com o servidor.');

/** Plano de anúncios da estratégia ou do funil. Quem usa passa `key={origemId}`: trocar de origem remonta. */
export default function AdPlan({ origem, origemId, brief, empresa = 'a empresa' }: AdPlanProps) {
  const [plan, setPlan] = useState<AdPlanView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'analyzing' | 'saving'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    getAdPlan(origem, origemId)
      .then((p) => alive && setPlan(p))
      .catch((e) => alive && setError(messageOf(e)))
      .finally(() => alive && setState('ready'));
    return () => {
      alive = false;
    };
  }, [origem, origemId]);

  async function run(next: 'analyzing' | 'saving', work: () => Promise<AdPlanView>) {
    setState(next);
    setError(null);
    setConfirming(false);
    try {
      setPlan(await work());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setState('ready');
    }
  }

  const analyze = () => run('analyzing', () => analyzeAds(origem, origemId));
  const edit = (change: AdPlanEdit) => run('saving', () => editAdPlan(origem, origemId, change));
  const busy = state !== 'ready';

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <section className={`${CARD} gap-3`} aria-label="Plano de anúncios">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[1.25rem] font-semibold">Plano de anúncios</h2>
            <p className={HINT}>
              {plan ? `Análise de ${formatDate(plan.analisadoEm)}, com pesquisa na web.` : 'A IA pesquisa o mercado de hoje, diz onde anunciar (Google Ads, Meta Ads) e explica cada escolha.'} Nada é anunciado pelo sistema.
            </p>
            <a className="text-accent-text text-[0.8125rem] font-semibold" href="#caminho-da-venda">
              Ver o caminho da venda, de quem vê até quem renova
            </a>
          </div>
          {confirming ? (
            <span className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
              Refazer apaga as aprovações.
              <button type="button" className={btn('danger', 'sm')} onClick={() => void analyze()}>
                Refazer
              </button>
              <button type="button" className={btn('quiet', 'sm')} onClick={() => setConfirming(false)}>
                Cancelar
              </button>
            </span>
          ) : (
            <button type="button" className={btn(plan ? 'quiet' : 'primary', 'sm')} disabled={busy} onClick={() => (plan ? setConfirming(true) : void analyze())}>
              {state === 'analyzing' ? 'Analisando…' : plan ? 'Analisar de novo' : 'Analisar e montar o plano'}
            </button>
          )}
        </div>
        {state === 'analyzing' && (
          <p className={HINT} role="status">
            Pesquisando na web. Pode levar alguns minutos.
          </p>
        )}
        {error && (
          <p className="text-danger text-[0.875rem]" role="alert">
            {error}
          </p>
        )}
      </section>
      {plan && (
        <PlanView
          key={plan.analisadoEm}
          plan={plan}
          brief={brief}
          empresa={empresa}
          busy={busy}
          onItem={(id, change) => void edit({ item: { id, ...change } })}
          onApproveAll={() => void edit({ todos: true })}
        />
      )}
      <SalesPath brief={brief} empresa={empresa} redesDoPlano={plan?.canais.map((c) => c.rede) ?? []} />
    </div>
  );
}
