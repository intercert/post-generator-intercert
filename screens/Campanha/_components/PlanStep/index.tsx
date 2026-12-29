'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CARD, FOCUS_RING, HINT } from '@/styles/agencia';
import { campaignHref, PLAN_PARTS, PLAN_PART_LABEL, type PlanPart } from '@/lib/campaign/steps';
import { useCampaign } from '@/screens/Campanha/campaign-store';
import CampaignStatus from '@/screens/Campanha/_components/CampaignStatus';
import StrategyPanel from '@/screens/Estrategia';
import FunnelPanel from '@/screens/Funil';
import ResearchPanel from '@/screens/Pesquisa';
import TrafficPanel from '@/screens/Trafego';
import type { PlanStepProps } from './types';

const PART = `inline-flex items-center px-3.5 py-1.5 border border-line rounded-full bg-surface-high text-[0.875rem] font-medium text-ink no-underline hover:border-accent-text aria-[current=page]:border-accent aria-[current=page]:bg-accent-wash aria-[current=page]:font-semibold ${FOCUS_RING}`;

const HELP: Record<PlanPart, string> = {
  pesquisa: 'O que o mercado diz: a IA busca na web e mostra as fontes.',
  estrategia: 'O funil de vendas em camadas, com anúncio, mensagens e respostas prontas.',
  funil: 'As peças de conteúdo de cada etapa. Você aprova, e só então elas vão para a agência.',
  anuncio: 'As contas da verba e os textos do anúncio. Nada é anunciado por aqui: quem publica é você, no Gerenciador de Anúncios.'
};

/** Passo 2: pesquisa, estratégia, funil de peças e anúncio num lugar só. */
export default function PlanStep({ parte, focus, onShow }: PlanStepProps) {
  const campaign = useCampaign();
  const openId = useSearchParams().get('id');
  const research = campaign?.steps.pesquisa.status === 'feito' ? campaign.steps.pesquisa.value.id : '';
  const strategy = campaign?.steps.estrategia;
  // Enquanto a da campanha não fica pronta, não mostra uma estratégia antiga no lugar dela
  const building = !openId && (strategy?.status === 'pendente' || strategy?.status === 'rodando');

  const href = (part: PlanPart) =>
    part === 'estrategia'
      ? campaignHref({ passo: 'plano', id: focus })
      : campaignHref({ passo: 'plano', parte: part, id: part === 'pesquisa' ? research : '', estrategia: focus });

  return (
    <>
      <CampaignStatus />
      <nav aria-label="Partes do plano">
        <ul className="flex flex-wrap gap-1.5 m-0 p-0 list-none">
          {PLAN_PARTS.map((part) => (
            <li key={part}>
              <Link className={PART} href={href(part)} aria-current={part === parte ? 'page' : undefined}>
                {PLAN_PART_LABEL[part]}
              </Link>
            </li>
          ))}
        </ul>
        <p className={`${HINT} mt-2`}>{HELP[parte]}</p>
      </nav>

      {parte === 'estrategia' &&
        (building ? (
          <p className={`${CARD} ${HINT}`} role="status">
            A estratégia desta campanha está sendo montada. Ela aparece aqui quando ficar pronta.
          </p>
        ) : (
          // A chave relê a lista quando a estratégia da campanha fica pronta
          <StrategyPanel key={strategy?.status === 'feito' ? strategy.value.id : ''} onShow={onShow} />
        ))}
      {parte === 'pesquisa' && <ResearchPanel key={research} />}
      {parte === 'funil' && <FunnelPanel />}
      {parte === 'anuncio' && <TrafficPanel />}
    </>
  );
}
