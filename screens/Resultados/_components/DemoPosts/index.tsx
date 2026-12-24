'use client';

import Link from 'next/link';
import Sentence from '@/components/ui/Sentence';
import { MOCK_TODAY } from '@/lib/mock/painel';
import { reachShareOf } from '@/lib/publishing/media-view';
import { DEMO_CARDS } from '../../mock-cards';
import { periodSuffix, resultsHref, withinPeriod } from '../../view-state';
import PostsPanel from '../PostsPanel';
import type { DemoPostsProps } from './types';

/** O "agora" dos exemplos: o fim do dia fixo de `lib/mock/painel.ts`. */
const DEMO_NOW = Date.parse(`${MOCK_TODAY}T23:59:59-03:00`);

/** Publicações com dados de exemplo (modo de exemplo ligado): o desenho completo, com os números do `lib/mock/painel.ts`. */
export default function DemoPosts({ period }: DemoPostsProps) {
  const inPeriod = DEMO_CARDS.filter((c) => withinPeriod(c.sortAt, DEMO_NOW, period));
  const reelShare = reachShareOf('reel', inPeriod);
  return (
    <PostsPanel
      posts={inPeriod}
      demo
      initialSelectedId="p1"
      emptyNote={<Link href={resultsHref({ view: 'publicacoes', period: 'tudo' })}>Ver tudo</Link>}
      headline={
        <Sentence>
          {reelShare === null ? (
            <>O que foi publicado{periodSuffix(period)}.</>
          ) : (
            <>
              Os <span className="text-pop-text">Reels</span> puxaram {reelShare}% do alcance{periodSuffix(period)}.
            </>
          )}
        </Sentence>
      }
    />
  );
}
