'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CARD, FIELD, FIELD_INPUT, HINT, LABEL, btn } from '@/styles/agencia';
import { campaignHref } from '@/lib/campaign/steps';
import { getStrategy, listStrategies } from '@/lib/strategy/client';
import type { StrategyListItem, StrategyView } from '@/lib/strategy/types';
import { useCampaign } from '@/screens/Campanha/campaign-store';
import CampaignStatus from '@/screens/Campanha/_components/CampaignStatus';
import LayerProduction from '@/screens/Campanha/_components/LayerProduction';
import type { CreateStepProps } from './types';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Não foi possível ler as estratégias.');

/** Passo 3: cada camada da estratégia vira post, dia do Calendário, roteiro ou arte. */
export default function CreateStep({ focus, onShow }: CreateStepProps) {
  const router = useRouter();
  const picked = useSearchParams().get('estrategia');
  const campaign = useCampaign();
  const [list, setList] = useState<StrategyListItem[] | null>(null);
  const [loaded, setLoaded] = useState<StrategyView | null>(null);
  const [failed, setFailed] = useState<{ id: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const status = campaign?.steps.estrategia.status;
  const building = !picked && (status === 'pendente' || status === 'rodando');
  const selected = building ? '' : focus || list?.[0]?.id || '';
  const estrategia = loaded?.id === selected ? loaded : null;
  const error = failed && failed.id === selected ? failed.message : null;

  // O botão "Próximo" precisa saber qual estratégia está aqui
  useEffect(() => onShow(selected), [selected, onShow]);

  useEffect(() => {
    let active = true;
    listStrategies().then(
      (items) => active && setList(items),
      (e: unknown) => active && setFailed({ id: '', message: messageOf(e) })
    );
    return () => {
      active = false;
    };
  }, [attempt, status]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    getStrategy(selected).then(
      (value) => active && setLoaded(value),
      (e: unknown) => active && setFailed({ id: selected, message: messageOf(e) })
    );
    return () => {
      active = false;
    };
  }, [selected, attempt]);

  const retry = () => {
    setFailed(null);
    setAttempt((n) => n + 1);
  };

  return (
    <>
      <CampaignStatus production />

      {building && (
        <p className={`${CARD} ${HINT}`} role="status">
          A estratégia desta campanha está sendo montada. O que dá para criar aparece aqui quando ela ficar pronta.
        </p>
      )}

      {!building && list && list.length > 0 && (
        <label className={`${FIELD} max-w-[32rem]`}>
          <span className={LABEL}>Estratégia</span>
          <select className={FIELD_INPUT} value={selected} onChange={(e) => router.replace(campaignHref({ passo: 'criar', estrategia: e.target.value }), { scroll: false })}>
            {!list.some((i) => i.id === selected) && <option value={selected}>Escolha a estratégia</option>}
            {list.map((i) => (
              <option key={i.id} value={i.id}>
                {i.titulo}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && (
        <div className={`${CARD} items-start gap-2`} role="alert">
          <p>{error}</p>
          <button type="button" className={btn('primary', 'sm')} onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}

      {!building && !error && !estrategia && (selected || !list) && (
        <p className={HINT} role="status">
          Abrindo a estratégia…
        </p>
      )}

      {!building && !error && list && !selected && (
        <div className={`${CARD} items-start gap-3`}>
          <p>Ainda não há estratégia. Peça uma campanha e o que dá para criar aparece aqui.</p>
          <Link className={btn('primary', 'sm')} href={campaignHref({ passo: 'pedir' })}>
            Ir para o Pedir
          </Link>
        </div>
      )}

      {estrategia && (
        <>
          {estrategia.camadas.map((layer, i) => (
            <LayerProduction key={`${estrategia.id}:${i}`} estrategia={estrategia} layer={layer} position={i + 1} />
          ))}
          <p className={HINT}>
            As peças de conteúdo vão para a agência pelo{' '}
            <Link className="text-accent-text underline" href={campaignHref({ passo: 'plano', parte: 'funil', estrategia: estrategia.id })}>
              funil de peças
            </Link>
            .
          </p>
        </>
      )}
    </>
  );
}
