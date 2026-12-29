// ESCRITA na Marketing API, separada de propósito do lib/ads/ (que só lê). Aqui só existem: criar os quatro objetos
// (sempre pausados, ver payloads.ts), apagar o que acabou de ser criado quando uma etapa falha, e duas leituras de apoio.
// Não há pedido de edição: o sistema não ativa nem muda orçamento. O fetch é injetável para os testes.
import { ADS_API_VERSION } from '@/lib/ads/meta-ads';
import { ApiError } from '@/lib/api-error';
import { adParams, adSetParams, campaignParams, creativeParams, type AdSetArgs, type CreativeArgs } from '@/lib/boost/payloads';
import { metaCall } from '@/lib/publishing/meta-call';

/** Páginas lidas no máximo ao procurar a Página ligada ao Instagram (100 por vez). */
const MAX_PAGE_LISTS = 3;

export interface FacebookPage {
  id: string;
  nome: string;
}

export interface BoostProvider {
  /** A Página do Facebook ligada a esta conta do Instagram; nulo se o token não enxerga nenhuma. */
  paginaDoInstagram(token: string, igUserId: string): Promise<FacebookPage | null>;
  /** Falso só quando a Meta diz com todas as letras que a mídia não pode virar anúncio. */
  podeImpulsionar(token: string, mediaId: string): Promise<boolean>;
  criarCampanha(token: string, adAccountId: string, nome: string, comLink: boolean): Promise<string>;
  criarConjunto(token: string, adAccountId: string, args: AdSetArgs): Promise<string>;
  criarCriativo(token: string, adAccountId: string, args: CreativeArgs): Promise<string>;
  criarAnuncio(token: string, adAccountId: string, nome: string, adSetId: string, creativeId: string): Promise<string>;
  apagar(token: string, id: string): Promise<void>;
}

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

export function metaBoostProvider(fetchImpl: typeof fetch = fetch): BoostProvider {
  const call = metaCall(fetchImpl);

  const create = async (adAccountId: string, edge: 'campaigns' | 'adsets' | 'adcreatives' | 'ads', token: string, params: Record<string, string>) => {
    const body = await call('POST', `${ADS_API_VERSION}/act_${encodeURIComponent(adAccountId)}/${edge}`, token, params);
    // Sem id não dá para saber se foi criado: erro que não é recusa, tratado como resultado incerto
    if (!isObject(body) || typeof body.id !== 'string' || !body.id) throw new ApiError('A Meta não devolveu o identificador do que foi pedido.', 502);
    return body.id;
  };

  return {
    async paginaDoInstagram(token, igUserId) {
      let after = '';
      for (let i = 0; i < MAX_PAGE_LISTS; i++) {
        const body = await call('GET', `${ADS_API_VERSION}/me/accounts`, token, { fields: 'id,name,instagram_business_account', limit: '100', ...(after ? { after } : {}) });
        const data = isObject(body) && Array.isArray(body.data) ? body.data.filter(isObject) : [];
        const found = data.find((p) => isObject(p.instagram_business_account) && p.instagram_business_account.id === igUserId);
        if (found && typeof found.id === 'string') return { id: found.id, nome: typeof found.name === 'string' ? found.name : found.id };
        const paging = isObject(body) && isObject(body.paging) ? body.paging : {};
        after = paging.next && isObject(paging.cursors) && typeof paging.cursors.after === 'string' ? paging.cursors.after : '';
        if (!after) break;
      }
      return null;
    },
    async podeImpulsionar(token, mediaId) {
      const body = await call('GET', `${ADS_API_VERSION}/${encodeURIComponent(mediaId)}`, token, { fields: 'boost_eligibility_info' });
      const info = isObject(body) ? body.boost_eligibility_info : undefined;
      return !(isObject(info) && info.eligible_to_boost === false);
    },
    criarCampanha: (token, adAccountId, nome, comLink) => create(adAccountId, 'campaigns', token, campaignParams(nome, comLink)),
    criarConjunto: (token, adAccountId, args) => create(adAccountId, 'adsets', token, adSetParams(args)),
    criarCriativo: (token, adAccountId, args) => create(adAccountId, 'adcreatives', token, creativeParams(args)),
    criarAnuncio: (token, adAccountId, nome, adSetId, creativeId) => create(adAccountId, 'ads', token, adParams(nome, adSetId, creativeId)),
    async apagar(token, id) {
      await call('DELETE', `${ADS_API_VERSION}/${encodeURIComponent(id)}`, token, {});
    }
  };
}
