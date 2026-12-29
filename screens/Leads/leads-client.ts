// Chamadas da tela de leads às rotas do contrato (lib/leads/lead-types.ts) e à leitura dos funis (/api/agentes/funil).
// Todas são rápidas (sem keep-alive): o erro vem no status e a mensagem em português no corpo ({ error }).
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { FunnelListItem, FunnelView } from '@/lib/agents/funnel-types';
import type { LeadEdit, LeadInput, LeadSummary, LeadView } from '@/lib/leads/lead-types';

const base = '/api/leads';
const leadUrl = (id: string) => `${base}/${encodeURIComponent(id)}`;

/** Os leads da empresa (opcionalmente só os de um funil), com o resumo que o servidor calculou. */
export const listLeads = (funnelId?: string) =>
  apiJson<{ leads: LeadView[]; resumo: LeadSummary }>(funnelId ? `${base}?funil=${encodeURIComponent(funnelId)}` : base, { cache: 'no-store' });

export const createLead = (lead: LeadInput) => apiJson<{ lead: LeadView }>(base, jsonRequest('POST', { lead })).then((r) => r.lead);

export const updateLead = (id: string, edit: LeadEdit) => apiJson<{ lead: LeadView }>(leadUrl(id), jsonRequest('PATCH', edit)).then((r) => r.lead);

export const deleteLead = (id: string) => apiJson<{ ok: true }>(leadUrl(id), jsonRequest('DELETE')).then(() => undefined);

/** Pede à IA uma mensagem de retorno (resposta demorada, com keep-alive). Nada é enviado. */
export async function suggestMessage(id: string): Promise<{ mensagem: string; aviso: string | null }> {
  const fallback = 'Não foi possível sugerir a mensagem.';
  const res = await fetch(`${leadUrl(id)}/sugestao`, jsonRequest('POST'));
  if (!res.ok) throw new Error(await errorFrom(res, fallback));
  return readKeepAliveJson(res, fallback);
}

export const markFollowUp = (id: string) => apiJson<{ lead: LeadView }>(`${leadUrl(id)}/retorno`, jsonRequest('POST')).then((r) => r.lead);

export const getCrmStatus = (id: string) => apiJson<{ configurado: boolean; motivo: string | null }>(`${leadUrl(id)}/crm`, { cache: 'no-store' });

export const sendLeadToCrm = (id: string, reenviar: boolean) => apiJson<{ lead: LeadView }>(`${leadUrl(id)}/crm`, jsonRequest('POST', { reenviar })).then((r) => r.lead);

/** Os funis da empresa, para filtrar e para escolher de onde o lead veio. */
export const listFunnels = () => apiJson<{ funis: FunnelListItem[] }>('/api/agentes/funil', { cache: 'no-store' }).then((r) => r.funis);

/** As peças de um funil. */
export const getFunnel = (id: string) => apiJson<{ funil: FunnelView }>(`/api/agentes/funil/${encodeURIComponent(id)}`, { cache: 'no-store' }).then((r) => r.funil);
