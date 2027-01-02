'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import MoreBox from '@/components/ui/MoreBox';
import PageHeader from '@/components/ui/PageHeader';
import { PAGE, btn } from '@/styles/agencia';
import { TOUCH } from '@/styles/touch';
import { campaignHref, focusedStrategy, readLocation, type CampaignStep } from '@/lib/campaign/steps';
import { useCampaign } from '@/screens/Campanha/campaign-store';
import AdsStep from '@/screens/Campanha/_components/AdsStep';
import AskStep from '@/screens/Campanha/_components/AskStep';
import CreateStep from '@/screens/Campanha/_components/CreateStep';
import PipelineButton from '@/screens/Campanha/_components/PipelineButton';
import PlanStep from '@/screens/Campanha/_components/PlanStep';
import StepBar from '@/screens/Campanha/_components/StepBar';
import FunnelPanel from '@/screens/Funil';
import PipelinesPanel from '@/screens/Pipelines';

const DESCRIPTION: Record<CampaignStep, string> = {
  pedir: 'Diga o que você quer vender. O resto vem nos próximos passos, e nada é publicado nem enviado sozinho.',
  plano: 'A estratégia e o funil, com a pesquisa de mercado. Aqui só se planeja.',
  criar: 'Posts, artes, roteiros e o funil de peças. Cada geração começa com o seu clique.',
  anuncios: 'Onde anunciar, os anúncios prontos e quanto gastar. Tudo no ar nasce pausado.',
  acompanhar: 'Cada estratégia vira cinco passos: imagem, postagem, captura, atendimento e resultado. Nada é gerado nem publicado sem o seu clique.'
};

/** A campanha em linha reta: Pedir → Plano → Criar → Acompanhar. O passo e o item aberto ficam no endereço. */
export default function CampaignApp() {
  const params = useSearchParams();
  const { passo, parte } = readLocation(params);
  const campaign = useCampaign();
  // A estratégia que o passo na tela mostrou por conta própria (a mais nova, quando o endereço não diz qual)
  const [shown, setShown] = useState('');
  const campaignStrategy = campaign?.steps.estrategia.status === 'feito' ? campaign.steps.estrategia.value.id : '';
  const focus = focusedStrategy(params, campaignStrategy, shown);

  const next = (to: CampaignStep, label: string, href: string = campaignHref({ passo: to, estrategia: focus })) => (
    <Link className={btn('primary', 'sm')} href={href}>
      {label}
    </Link>
  );

  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <PageHeader href="/campanha" title="Campanha" description={DESCRIPTION[passo]} />
      <StepBar passo={passo} focus={focus}>
        {passo === 'pedir' && next('plano', 'Próximo: Plano', campaignHref({ passo: 'plano', id: focus }))}
        {passo === 'plano' && next('criar', 'Próximo: Peças')}
        {passo === 'criar' && next('anuncios', 'Próximo: Anúncios')}
        {/* A chave relê se a nova estratégia já tem pipeline */}
        {passo === 'anuncios' && (focus ? <PipelineButton key={focus} estrategiaId={focus} /> : next('acompanhar', 'Próximo: Acompanhar'))}
        {passo === 'acompanhar' && next('pedir', 'Nova campanha', campaignHref({ passo: 'pedir' }))}
      </StepBar>

      {passo === 'pedir' && <AskStep onChange={() => setShown('')} />}
      {passo === 'plano' && <PlanStep parte={parte} focus={focus} onShow={setShown} />}
      {passo === 'criar' && <CreateStep focus={focus} onShow={setShown} />}
      {passo === 'criar' && <MoreBox title="Funil de peças: conteúdo para cada etapa" startOpen={parte === 'funil'}><FunnelPanel /></MoreBox>}
      {passo === 'anuncios' && <AdsStep focus={focus} onShow={setShown} calculator={parte === 'anuncio'} />}
      {passo === 'acompanhar' && <PipelinesPanel />}
    </main>
  );
}
