// O caminho da Campanha em cinco passos: Produto → Plano → Peças → Anúncios → Acompanhar. Aqui ficam os endereços de cada passo, a
// leitura deles e a tradução dos endereços antigos (/estrategia, /funil, /pesquisa, /trafego, /pipelines). Funções puras.

export const CAMPAIGN_PATH = '/campanha';

export const CAMPAIGN_STEPS = ['pedir', 'plano', 'criar', 'anuncios', 'acompanhar'] as const;
export type CampaignStep = (typeof CAMPAIGN_STEPS)[number];

export const CAMPAIGN_STEP_LABEL: Record<CampaignStep, string> = {
  pedir: 'Produto',
  plano: 'Plano',
  criar: 'Peças',
  anuncios: 'Anúncios',
  acompanhar: 'Acompanhar'
};

/** As partes do Plano, na ordem em que aparecem. */
export const PLAN_PARTS = ['pesquisa', 'estrategia', 'funil', 'anuncio'] as const;
export type PlanPart = (typeof PLAN_PARTS)[number];

export const PLAN_PART_LABEL: Record<PlanPart, string> = {
  pesquisa: 'Pesquisa',
  estrategia: 'Estratégia',
  funil: 'Funil de peças',
  anuncio: 'Calculadora de anúncio'
};

/**
 * `id` é o item aberto naquele ponto (pesquisa, estratégia, funil ou pipeline). `estrategia` é a estratégia em que se
 * está trabalhando, levada de um passo para o outro. `extra` são os campos que chegam preenchidos (ex.: `intencao`).
 */
export interface CampaignLocation {
  passo: CampaignStep;
  parte?: PlanPart;
  id?: string;
  estrategia?: string;
  extra?: Record<string, string>;
}

export function campaignHref({ passo, parte, id, estrategia, extra = {} }: CampaignLocation): string {
  const query = new URLSearchParams();
  if (passo !== 'pedir') query.set('passo', passo);
  if (passo === 'plano') query.set('parte', parte ?? 'estrategia');
  if (id) query.set('id', id);
  if (estrategia) query.set('estrategia', estrategia);
  for (const [key, value] of Object.entries(extra)) if (value) query.set(key, value);
  const text = query.toString();
  return text ? `${CAMPAIGN_PATH}?${text}` : CAMPAIGN_PATH;
}

type Params = Pick<URLSearchParams, 'get'>;

const oneOf = <T extends string>(options: readonly T[], value: string | null, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** O passo e a parte do Plano que o endereço pede; valor desconhecido cai no começo. */
export function readLocation(params: Params): { passo: CampaignStep; parte: PlanPart } {
  const passo = oneOf(CAMPAIGN_STEPS, params.get('passo'), 'pedir');
  const parte = oneOf(PLAN_PARTS, params.get('parte'), 'estrategia');
  // O funil de peças e a calculadora mudaram de passo: os endereços antigos continuam valendo
  if (passo === 'plano' && parte === 'funil') return { passo: 'criar', parte };
  if (passo === 'plano' && parte === 'anuncio') return { passo: 'anuncios', parte };
  return { passo, parte };
}

/**
 * A estratégia em que se está trabalhando, para os botões de próximo passo. O endereço vale mais; depois a da campanha
 * aberta; por último a que o painel mostrou por conta própria (a mais nova). Vazio: nenhuma.
 */
export function focusedStrategy(params: Params, campaignStrategyId: string, shownId: string): string {
  const { passo, parte } = readLocation(params);
  const opened = passo === 'plano' && parte === 'estrategia' ? params.get('id') : null;
  return params.get('estrategia') || opened || campaignStrategyId || shownId;
}

/** As telas antigas e o lugar delas no caminho. */
export const LEGACY_ROUTES = {
  '/pesquisa': { passo: 'plano', parte: 'pesquisa' },
  '/estrategia': { passo: 'plano', parte: 'estrategia' },
  '/funil': { passo: 'plano', parte: 'funil' },
  '/trafego': { passo: 'plano', parte: 'anuncio' },
  '/pipelines': { passo: 'acompanhar' }
} as const satisfies Record<string, Pick<CampaignLocation, 'passo' | 'parte'>>;

export type LegacyRoute = keyof typeof LEGACY_ROUTES;

/** O endereço novo de um antigo, com todos os parâmetros que vieram (`id`, `intencao`, `objetivo`, `anunciar`…). */
export function legacyHref(route: LegacyRoute, searchParams: Record<string, string | string[] | undefined>): string {
  const target: Pick<CampaignLocation, 'passo' | 'parte'> = LEGACY_ROUTES[route];
  const base = campaignHref(target);
  const query = new URLSearchParams(base.slice(base.indexOf('?') + 1));
  for (const [key, value] of Object.entries(searchParams)) {
    // `passo` e `parte` são do caminho novo: o que vier no endereço antigo não troca o destino
    if (key === 'passo' || key === 'parte') continue;
    for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined) query.append(key, item);
  }
  return `${CAMPAIGN_PATH}?${query}`;
}

/** Endereço de um item aberto dentro de um passo, mantendo a estratégia em que se está trabalhando. */
export function openItemHref(location: Pick<CampaignLocation, 'passo' | 'parte'>, id: string | null, search: string): string {
  const estrategia = location.parte === 'estrategia' ? '' : (new URLSearchParams(search).get('estrategia') ?? '');
  return campaignHref({ ...location, id: id ?? undefined, estrategia });
}
