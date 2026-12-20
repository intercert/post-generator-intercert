'use client';

import DemoNote from '@/components/ui/DemoNote';
import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import { publishedCards, reachShareOf } from '@/lib/publishing/media-view';
import { DEMO_CARDS } from '../../mock-cards';
import PostsPanel from '../PostsPanel';

/** Posts com dados de exemplo (modo de exemplo ligado): o desenho completo, com os números do `lib/mock/painel.ts`. */
export default function DemoPosts() {
  const reelShare = reachShareOf('reel', DEMO_CARDS);
  return (
    <PostsPanel
      posts={DEMO_CARDS}
      demo
      initialSelectedId="p1"
      top={<DemoNote />}
      headline={
        <Sentence>
          Foram <Hot>{publishedCards(DEMO_CARDS).length} publicações</Hot> nos últimos 30 dias, com os <span className="text-pop-text">Reels</span> puxando {reelShare}% do alcance.
        </Sentence>
      }
    />
  );
}
