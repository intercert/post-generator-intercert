'use client';

import Link from 'next/link';
import PlaceInCalendar from '@/components/ui/PlaceInCalendar';
import { CARD, CHIP, HINT, btn } from '@/styles/agencia';
import { isRunning, STEP_IDS, type StepId } from '@/lib/campaign/sequence';
import { campaignHref } from '@/lib/campaign/steps';
import { scriptDay } from '@/lib/handoff/planning';
import { retryStep, useCampaign, useSaveState } from '@/screens/Campanha/campaign-store';
import type { CampaignStatusProps } from './types';

const WARN = `${CHIP} bg-warn-wash text-warn-text`;
const STATUS_LABEL = { pendente: 'Na fila', rodando: 'Em andamento…', feito: 'Pronto', erro: 'Falhou' } as const;
const TITLE: Record<StepId, string> = { pesquisa: 'Pesquisa de mercado', estrategia: 'Estratégia', roteiro: 'Roteiro de vídeo' };

/** O andamento da campanha aberta: o que já ficou pronto, o que falhou (com "tentar de novo") e onde ver cada um. */
export default function CampaignStatus({ production = false }: CampaignStatusProps) {
  const campaign = useCampaign();
  const save = useSaveState();
  if (!campaign) return null;
  const busy = isRunning(campaign);
  const { pesquisa, estrategia, roteiro } = campaign.steps;
  const strategyId = estrategia.status === 'feito' ? estrategia.value.id : '';

  const open = (href: string, label: string) => (
    <Link className={btn('quiet', 'sm')} href={href}>
      {label}
    </Link>
  );

  const ready: Record<StepId, () => React.ReactNode> = {
    pesquisa: () =>
      pesquisa.status === 'feito' && open(campaignHref({ passo: 'plano', parte: 'pesquisa', id: pesquisa.value.id, estrategia: strategyId }), 'Ver a pesquisa'),
    estrategia: () =>
      estrategia.status === 'feito' && (
        <>
          {estrategia.value.origem === 'modelo' && <span className={WARN}>Plano padrão: a IA falhou</span>}
          {open(campaignHref({ passo: 'plano', id: strategyId }), 'Ver a estratégia')}
        </>
      ),
    roteiro: () =>
      roteiro.status === 'feito' && (
        <>
          {roteiro.value.origem === 'modelo' && <span className={WARN}>Roteiro padrão: a IA falhou</span>}
          {open(`/roteiros?id=${encodeURIComponent(roteiro.value.id)}`, 'Abrir o roteiro')}
          {production && <PlaceInCalendar key={roteiro.value.id} draft={scriptDay(roteiro.value)} />}
        </>
      )
  };

  return (
    <section className={`${CARD} gap-3 [overflow-wrap:anywhere]`} aria-label="Andamento da campanha">
      <p className="m-0 font-semibold">Campanha: {campaign.pedido}</p>
      <ul className="flex flex-col gap-2 m-0 p-0 list-none">
        {STEP_IDS.map((id) => {
          const state = campaign.steps[id];
          if (state.status === 'pulado') return null;
          return (
            <li key={id} className="flex flex-wrap items-center gap-2 pt-2 border-t border-line" aria-busy={state.status === 'rodando'}>
              <span className="text-[0.9375rem] font-semibold">
                {TITLE[id]}
                {state.status === 'feito' && <span className="font-normal">: {state.value.titulo}</span>}
              </span>
              <span className={HINT} role="status">
                {STATUS_LABEL[state.status]}
              </span>
              {state.status === 'feito' && ready[id]()}
              {state.status === 'erro' && (
                <>
                  <span className="text-danger text-[0.875rem]" role="alert">
                    {state.message}
                  </span>
                  <button type="button" className={btn('primary', 'sm')} disabled={busy} onClick={() => retryStep(id)}>
                    Tentar de novo
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {busy && <p className={HINT}>Pode mudar de passo: a montagem continua. Só recarregar a página interrompe.</p>}
      {save.falhou && <p className={HINT}>Não foi possível salvar este resumo: ele some ao recarregar a página. Cada resultado continua salvo.</p>}
    </section>
  );
}
