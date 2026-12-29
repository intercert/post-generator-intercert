// Os corpos dos pedidos de CRIAÇÃO na Marketing API. Regra do sistema: tudo nasce PAUSED; não existe aqui nenhum caminho
// que escreva outro status. Quem ativa é o dono, no Gerenciador de Anúncios.
//
// Conferido na documentação oficial da Meta em 2026-12-29:
// - campanha: special_ad_categories é obrigatório (lista vazia quando não há categoria);
// - conjunto: lifetime_budget exige end_time; targeting_automation.advantage_audience tem de vir explícito (v23+);
// - criativo de mídia existente: object_id (Página), instagram_user_id, source_instagram_media_id e call_to_action opcional
//   ("Use Posts as Instagram Ads");
// - anúncio: name, adset_id, creative {creative_id} e status.
// Não verificado contra a conta real (só a Meta, ao criar, confirma a combinação de objetivo e otimização).
import { endTime, startTime } from '@/lib/boost/rules';
import type { BoostAudience } from '@/lib/boost/types';

export const PAUSED = 'PAUSED';
const COUNTRIES = ['BR'];
const GENDER_CODE = { todos: [], homens: [1], mulheres: [2] } as const;

export interface AdSetArgs extends BoostAudience {
  nome: string;
  campaignId: string;
  pageId: string;
  totalCentavos: number;
  inicio: string;
  fim: string;
  /** Com link, o anúncio otimiza cliques no link; sem link, engajamento no próprio post. */
  comLink: boolean;
}

export function campaignParams(nome: string, comLink: boolean): Record<string, string> {
  return {
    name: nome,
    objective: comLink ? 'OUTCOME_TRAFFIC' : 'OUTCOME_ENGAGEMENT',
    buying_type: 'AUCTION',
    special_ad_categories: '[]',
    is_adset_budget_sharing_enabled: 'false',
    status: PAUSED
  };
}

export function adSetParams(a: AdSetArgs): Record<string, string> {
  const genders = GENDER_CODE[a.genero];
  return {
    name: a.nome,
    campaign_id: a.campaignId,
    // Orçamento total do período: a Meta não gasta acima dele, o que vale como máximo confirmado pelo dono
    lifetime_budget: String(a.totalCentavos),
    start_time: startTime(a.inicio),
    end_time: endTime(a.fim),
    billing_event: 'IMPRESSIONS',
    bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    ...(a.comLink
      ? { optimization_goal: 'LINK_CLICKS' }
      : { optimization_goal: 'POST_ENGAGEMENT', destination_type: 'ON_POST', promoted_object: JSON.stringify({ page_id: a.pageId }) }),
    targeting: JSON.stringify({
      geo_locations: { countries: COUNTRIES },
      age_min: a.idadeMin,
      age_max: a.idadeMax,
      ...(genders.length ? { genders } : {}),
      publisher_platforms: ['instagram'],
      // Desligado para o público ser exatamente o que o dono viu na confirmação
      targeting_automation: { advantage_audience: 0 }
    }),
    status: PAUSED
  };
}

export interface CreativeArgs {
  nome: string;
  pageId: string;
  igUserId: string;
  mediaId: string;
  link: string | null;
}

export function creativeParams(a: CreativeArgs): Record<string, string> {
  return {
    name: a.nome,
    object_id: a.pageId,
    instagram_user_id: a.igUserId,
    source_instagram_media_id: a.mediaId,
    ...(a.link ? { call_to_action: JSON.stringify({ type: 'LEARN_MORE', value: { link: a.link } }) } : {})
  };
}

export function adParams(nome: string, adSetId: string, creativeId: string): Record<string, string> {
  return { name: nome, adset_id: adSetId, creative: JSON.stringify({ creative_id: creativeId }), status: PAUSED };
}
