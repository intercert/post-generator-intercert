// Só para testes: números de uma conta de exemplo (sem banco, sem rede) para os testes do Analista. Hoje é 17/12/2026; o
// período de 7 dias vai de 10/12 a 16/12 e o anterior de 03/12 a 09/12.
import { buildOverview, type OverviewResponse, type PeriodId } from '@/lib/account-view';
import { INSIGHTS_PERMISSION_WARNING } from '@/lib/account-view';
import type { DailyRow } from '@/lib/publishing/account-insights-types';
import type { MediaPostView } from '@/lib/publishing/media-view';
import { buildFacts, type FactsBundle } from '@/lib/agents/analyst-facts';

export const TODAY = '2026-12-17';
export const NOW = new Date('2026-12-17T15:00:00Z');

export const CONTA = { conectada: true, username: 'empresa.exemplo', estado: 'ativa', motivo: null } as const;

/** Um post coletado da Meta, com curtidas e comentários da listagem. */
export function post(id: string, publishedAt: string, likes: number | null, comments: number | null, tipo: MediaPostView['tipo'] = 'FEED', legenda = id): MediaPostView {
  return { id, tipo, origem: 'instagram', publishedAt, legenda, permalink: null, thumbnail: null, contagens: { likes, comments }, ultima: null, tentativa: null, serie: [] };
}

/** 3 posts no período de 7 dias (um reel e dois de feed) e 1 no anterior. */
export const POSTS: MediaPostView[] = [
  post('reel-1', '2026-12-15T15:00:00Z', 40, 5, 'REELS', 'Dicas para o seu certificado digital'),
  post('feed-1', '2026-12-12T15:00:00Z', 20, 2, 'FEED', 'Atendimento para quem é do interior'),
  post('feed-2', '2026-12-12T18:00:00Z', 10, 0, 'FEED', 'Fale com a gente pelo e-mail contato@empresa.com.br'),
  post('feed-0', '2026-12-05T15:00:00Z', 15, 5, 'FEED', 'Post da semana anterior')
];

const row = (day: string, over: Partial<DailyRow> = {}): DailyRow => ({
  day,
  collectedAt: new Date('2026-12-17T10:00:00Z'),
  provisional: false,
  followersCount: null,
  motivo: null,
  reach: null,
  views: null,
  profileViews: null,
  accountsEngaged: null,
  totalInteractions: null,
  profileLinksTaps: null,
  newFollowers: null,
  ...over
});

/** Como o token do dono é hoje: o total de seguidores vem, o resto (alcance, visualizações, seguidores novos) fica sem dado. */
export const ROWS_WITHOUT_PERMISSION: DailyRow[] = [row('2026-12-16', { followersCount: 1200, motivo: INSIGHTS_PERMISSION_WARNING })];

/** Com a permissão: alcance, visualizações e seguidores novos em todos os dias dos dois períodos. */
export const ROWS_WITH_PERMISSION: DailyRow[] = Array.from({ length: 14 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 11, 3 + i)).toISOString().slice(0, 10);
  const current = day >= '2026-12-10';
  return row(day, { reach: current ? 200 : 100, views: current ? 400 : 300, profileViews: 10, accountsEngaged: 5, totalInteractions: 20, newFollowers: current ? 3 : 2, followersCount: day === '2026-12-16' ? 1250 : null });
});

export function overviewOf(rows: DailyRow[], period: PeriodId = '7d'): OverviewResponse {
  return buildOverview({ conta: CONTA, rows, audience: null, period, today: TODAY });
}

export function bundleOf(rows: DailyRow[] = ROWS_WITHOUT_PERMISSION, period: PeriodId = '7d', posts: MediaPostView[] = POSTS): FactsBundle {
  return buildFacts({ overview: overviewOf(rows, period), posts, today: TODAY });
}
