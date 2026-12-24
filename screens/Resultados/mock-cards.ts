import { MOCK_POSTS, type MockPost } from '@/lib/mock/painel';
import type { PostCard } from '@/lib/publishing/media-view';

/** "12/12/2026" e "19h" (horário de Brasília, UTC-3) em milissegundos, para ordenar como os posts reais. */
function sortAtOf(date: string, hour: string): number {
  const [dd, mm, yyyy] = date.split('/').map(Number);
  return Date.UTC(yyyy, mm - 1, dd, Number.parseInt(hour, 10) + 3);
}

function cardOfMock(p: MockPost): PostCard {
  return {
    id: p.id,
    kind: p.kind,
    title: p.title,
    date: p.date,
    hour: p.hour,
    sortAt: sortAtOf(p.date, p.hour),
    origin: p.origin,
    status: p.status,
    tone: p.tone,
    thumbnailUrl: null,
    permalink: null,
    reach: p.reach,
    views: p.views,
    interactions: p.interactions,
    likes: p.likes,
    saves: p.saves,
    watchTime: p.watchTime,
    skipRate: p.skipRate,
    evolution: p.evolution,
    evolutionLabel: '7 dias',
    collectedAt: null,
    note: null
  };
}

/** Os posts de exemplo no formato da tela, para o modo de exemplo. */
export const DEMO_CARDS: readonly PostCard[] = MOCK_POSTS.map(cardOfMock);
