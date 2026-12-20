// Chamadas das telas às rotas dos salvos. `disponivel`/`salvo` falsos: o servidor ainda não tem a tabela.
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { ResearchView } from '@/lib/research/types';
import type { StrategyView } from '@/lib/strategy/types';
import type { VideoView } from '@/lib/video/types';
import type { ArtMeta, CampaignLinks, CampaignRecord, TrafficListItem, TrafficView } from './types';

const id = encodeURIComponent;
const fresh: RequestInit = { cache: 'no-store' };

export const listTrafficPlans = () => apiJson<{ planos: TrafficListItem[]; disponivel: boolean }>('/api/trafego/salvos', fresh);
export const getTrafficPlan = (planId: string) => apiJson<{ plano: TrafficView }>(`/api/trafego/salvos/${id(planId)}`, fresh).then((r) => r.plano);
export const deleteTrafficPlan = (planId: string) => apiJson<{ ok: true }>(`/api/trafego/salvos/${id(planId)}`, jsonRequest('DELETE'));

export interface OpenedCampaign {
  campanha: CampaignRecord;
  pesquisa: ResearchView | null;
  estrategia: StrategyView | null;
  roteiro: VideoView | null;
}

export const listCampaigns = () => apiJson<{ campanhas: CampaignRecord[]; disponivel: boolean }>('/api/campanhas', fresh);
export const createCampaignRecord = (pedido: string, comPesquisa: boolean) =>
  apiJson<{ salvo: boolean; id?: string }>('/api/campanhas', jsonRequest('POST', { pedido, comPesquisa }));
export const openCampaignRecord = (campaignId: string) => apiJson<OpenedCampaign>(`/api/campanhas/${id(campaignId)}`, fresh);
export const linkCampaignRecord = (campaignId: string, links: CampaignLinks) => apiJson<{ ok: true }>(`/api/campanhas/${id(campaignId)}`, jsonRequest('PATCH', links));
export const deleteCampaignRecord = (campaignId: string) => apiJson<{ ok: true }>(`/api/campanhas/${id(campaignId)}`, jsonRequest('DELETE'));

const layerQuery = (estrategiaId: string, camada: number) => `/api/artes?estrategiaId=${id(estrategiaId)}&camada=${camada}`;

export const listArts = (estrategiaId: string, camada: number) => apiJson<{ artes: ArtMeta[] }>(layerQuery(estrategiaId, camada), fresh).then((r) => r.artes);
export const deleteArts = (estrategiaId: string, camada: number) => apiJson<{ ok: true }>(layerQuery(estrategiaId, camada), jsonRequest('DELETE'));
export const chooseArt = (artId: string) => apiJson<{ ok: true }>(`/api/artes/${id(artId)}`, jsonRequest('PATCH', {}));
export const artImageUrl = (artId: string) => `/api/artes/${id(artId)}`;

export const saveArt = (form: FormData) => apiJson<{ salvo: boolean; id?: string }>('/api/artes', { method: 'POST', body: form });
