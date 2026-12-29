'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import DemoNote from '@/components/ui/DemoNote';
import PageHeader from '@/components/ui/PageHeader';
import { useDemoMode } from '@/hooks/use-demo';
import { cn } from '@/lib/utils';
import { BTN_QUIET_SM, PN_BAR, PN_NOTE, PN_PAGE, PN_TAB, PN_TABS } from '@/styles/painel';
import AdsView from './_components/AdsView';
import DemoAudience from './_components/DemoAudience';
import DemoOverview from './_components/DemoOverview';
import DemoPosts from './_components/DemoPosts';
import DemoStories from './_components/DemoStories';
import ExportDialog from './_components/ExportDialog';
import RealAudience from './_components/RealAudience';
import RealOverview from './_components/RealOverview';
import RealPosts from './_components/RealPosts';
import RealStories from './_components/RealStories';
import SalesTable from './_components/SalesTable';
import {
  adsPeriod,
  effectivePeriod,
  overviewPeriod,
  parseResultsState,
  PERIOD_LABELS,
  periodsFor,
  resultsHref,
  VIEWS,
  type PublicationKind,
  type ResultsState
} from './view-state';

const KINDS: readonly { id: PublicationKind; label: string }[] = [
  { id: 'posts', label: 'Posts e reels' },
  { id: 'stories', label: 'Stories' }
];

/** Aba que é um link: a visão e o tipo ficam no endereço, então voltar e abrir em outra aba funcionam. */
const linkTab = (active: boolean) => cn(PN_TAB, 'min-h-8 whitespace-nowrap no-underline', active && 'bg-accent text-on-accent hover:text-on-accent');

/** Com a gaveta de uma publicação aberta, a página encolhe e cola à esquerda. */
const WITH_DRAWER = 'min-[1100px]:has-[[data-drawer]]:ml-0 min-[1100px]:has-[[data-drawer]]:w-[calc(100%-380px)]';

/**
 * Os resultados numa tela só: Resumo, Publicações, Público e Anúncios, um seletor de período e o relatório como
 * exportação. Cada visão usa os números de exemplo quando o modo está ligado (os anúncios são sempre os reais).
 */
export default function ResultsScreen() {
  const state = parseResultsState(useSearchParams());
  const { view, kind, exporting } = state;
  const { demo } = useDemoMode();
  const periods = periodsFor(view, kind);
  const period = effectivePeriod(state.period, view, kind);

  // Período e janela não entram no histórico do navegador; o Next acompanha o replaceState
  const replace = (next: Partial<ResultsState>) => window.history.replaceState(null, '', resultsHref({ ...state, ...next }));

  return (
    <main className={cn(PN_PAGE, WITH_DRAWER)}>
      <PageHeader
        href="/visao-geral"
        title="Resultados"
        description="Como a conta andou, o que foi publicado, quem acompanha e o que os anúncios trouxeram."
        actions={
          <button type="button" className={BTN_QUIET_SM} onClick={() => replace({ exporting: true })}>
            Exportar relatório
          </button>
        }
      />

      <div className={PN_BAR}>
        <nav aria-label="Visões dos resultados" className="max-w-full">
          <ul className={cn(PN_TABS, 'max-w-full overflow-x-auto [scrollbar-width:none]')}>
            {VIEWS.map((v) => (
              <li key={v.id} className="flex-none">
                <Link href={resultsHref({ ...state, view: v.id })} className={linkTab(v.id === view)} aria-current={v.id === view ? 'page' : undefined}>
                  {v.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {periods.length > 0 ? (
          <div className={PN_TABS} role="tablist" aria-label="Período de análise">
            {periods.map((p) => (
              <button key={p} type="button" role="tab" className={PN_TAB} aria-selected={p === period} onClick={() => replace({ period: p })}>
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        ) : (
          <span className={PN_NOTE}>Leitura mais recente do público, sem período.</span>
        )}
      </div>

      {view === 'publicacoes' && (
        <nav aria-label="Tipo de publicação" className="self-start">
          <ul className={PN_TABS}>
            {KINDS.map((k) => (
              <li key={k.id}>
                <Link href={resultsHref({ ...state, kind: k.id })} className={linkTab(k.id === kind)} aria-current={k.id === kind ? 'page' : undefined}>
                  {k.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {demo && view !== 'anuncios' && <DemoNote />}

      {view === 'resumo' && (demo ? <DemoOverview period={overviewPeriod(state.period)} /> : <RealOverview period={overviewPeriod(state.period)} />)}
      {view === 'publicacoes' && kind === 'posts' && (demo ? <DemoPosts period={period} /> : <RealPosts period={period} />)}
      {view === 'publicacoes' && kind === 'stories' && (demo ? <DemoStories period={period} /> : <RealStories period={period} />)}
      {view === 'publicacoes' && !demo && <SalesTable />}
      {view === 'publico' && (demo ? <DemoAudience /> : <RealAudience />)}
      {view === 'anuncios' && <AdsView period={adsPeriod(state.period)} />}

      {exporting && <ExportDialog period={overviewPeriod(state.period)} onClose={() => replace({ exporting: false })} />}
    </main>
  );
}
