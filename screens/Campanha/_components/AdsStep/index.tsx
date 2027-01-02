'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import AdPlan from '@/components/ui/AdPlan';
import MoreBox from '@/components/ui/MoreBox';
import { briefOfStrategy } from '@/lib/ad-plan/brief';
import { campaignHref } from '@/lib/campaign/steps';
import { getStrategy, listStrategies } from '@/lib/strategy/client';
import type { StrategyView } from '@/lib/strategy/types';
import TrafficPanel from '@/screens/Trafego';
import { CARD, HINT, btn } from '@/styles/agencia';
import type { AdsStepProps } from './types';

/** Passo 4: o plano de anúncios da estratégia, o link que conta a venda e a calculadora. */
export default function AdsStep({ focus, onShow, calculator }: AdsStepProps) {
  const [strategy, setStrategy] = useState<StrategyView | null>(null);
  const [newest, setNewest] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = focus || newest || '';

  useEffect(() => {
    let alive = true;
    listStrategies().then(
      (items) => alive && setNewest(items[0]?.id ?? ''),
      (e: Error) => alive && setError(e.message)
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    onShow(selected);
    if (!selected) return;
    let alive = true;
    getStrategy(selected).then(
      (value) => alive && setStrategy(value),
      (e: Error) => alive && setError(e.message)
    );
    return () => {
      alive = false;
    };
  }, [selected, onShow]);

  return (
    <>
      <section className={`${CARD} gap-3`} aria-label="Antes de anunciar">
        <h2 className="font-display text-[1.25rem] font-semibold">Antes de anunciar</h2>
        <p className={HINT}>Anuncie com um link que vai para o seu site: é por ele que a venda é contada. Para anunciar na Meta por aqui, impulsione um post usando esse link.</p>
        <div className="flex flex-wrap gap-2">
          <Link className={btn('primary', 'sm')} href="/links">
            Criar o link do site
          </Link>
          <Link className={btn('quiet', 'sm')} href="/visao-geral?ver=publicacoes">
            Impulsionar um post
          </Link>
        </div>
      </section>

      {error && (
        <p className={`${CARD} text-danger text-[0.875rem]`} role="alert">
          {error}
        </p>
      )}
      {newest === '' && !focus && (
        <p className={`${CARD} ${HINT}`}>
          O plano de anúncios nasce de uma estratégia. <Link className="text-accent-text underline" href={campaignHref({ passo: 'plano' })}>Faça o Plano primeiro</Link>.
        </p>
      )}
      {strategy && strategy.id === selected && <AdPlan key={strategy.id} origem="estrategia" origemId={strategy.id} brief={briefOfStrategy(strategy)} />}

      <MoreBox title="Calculadora: quanto gastar" startOpen={calculator}>
        <TrafficPanel />
      </MoreBox>
    </>
  );
}
