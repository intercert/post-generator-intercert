// Leitura dos anúncios pela Marketing API da Meta. SÓ LEITURA: aqui só existem pedidos GET, então nada é criado,
// editado, pausado nem gasto. O fetch é injetável para os testes. O token vai só no parâmetro access_token (metaCall).
//
// Campos conferidos na documentação oficial em 2026-12-22 (Ad Account Insights, Ads Action Stats, Ads Pixel Stats).
// Não verificado contra a conta real: o formato exato dos itens das estatísticas do Pixel (a doc não traz exemplo;
// os nomes `value`, `event` e `count` vêm do SDK oficial).
import { ApiError } from '@/lib/api-error';
import { metaCall } from '@/lib/publishing/meta-call';
import type { AdsAccount, AdsDay, AdsNumbers, AdsRow, PixelEvent } from '@/lib/ads/types';

/** A Marketing API muda de versão; fixar evita que a resposta mude sozinha. Ao subir, conferir o changelog. */
export const ADS_API_VERSION = 'v27.0';

/** Conjunto "offsite_conversion.fb_pixel_*": eventos do Pixel no site. Não somar com os "omni_*" (contaria duas vezes). */
export const ACTION = {
  visitas: 'landing_page_view',
  carrinhos: 'offsite_conversion.fb_pixel_add_to_cart',
  checkouts: 'offsite_conversion.fb_pixel_initiate_checkout',
  compras: 'offsite_conversion.fb_pixel_purchase',
  conversas: 'onsite_conversion.messaging_conversation_started_7d'
} as const;

const METRIC_FIELDS = 'spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,actions,action_values';
const LEVEL_FIELDS = {
  account: METRIC_FIELDS,
  campaign: `campaign_id,campaign_name,${METRIC_FIELDS}`,
  ad: `ad_id,ad_name,campaign_name,${METRIC_FIELDS}`
} as const;
/** `account_status` da Meta para conta ativa. */
const ACTIVE_ACCOUNT = 1;
const PAGE_SIZE = 200;
export const MAX_PAGES = 5;

export interface DateRange {
  /** YYYY-MM-DD no fuso da conta de anúncios, os dois dias incluídos. */
  desde: string;
  ate: string;
}

export interface AdsProvider {
  lerConta(token: string, adAccountId: string): Promise<AdsAccount>;
  /** Os totais da conta; nulo quando não houve dado no período. O alcance vem da Meta, sem somar campanhas. */
  lerTotais(token: string, adAccountId: string, range: DateRange): Promise<AdsNumbers | null>;
  lerLinhas(token: string, adAccountId: string, level: 'campaign' | 'ad', range: DateRange): Promise<{ linhas: AdsRow[]; cortado: boolean }>;
  /** Os totais da conta dia a dia; a Meta só devolve os dias em que houve anúncio. */
  lerDias(token: string, adAccountId: string, range: DateRange): Promise<AdsDay[]>;
  lerPixel(token: string, pixelId: string): Promise<{ nome: string | null; ultimoEvento: string | null }>;
  lerEventosDoPixel(token: string, pixelId: string, desde: Date, ate: Date): Promise<PixelEvent[]>;
  /** Permissões concedidas ao token. */
  lerPermissoes(token: string): Promise<string[]>;
}

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;
const listOf = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter(isObject) : []);
const textOf = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

/** A Meta manda os números como texto ("12.34"). Ausente ou ilegível é nulo, nunca zero. */
function numberOf(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function actionOf(list: unknown, type: string): number | null {
  return numberOf(listOf(list).find((item) => item.action_type === type)?.value);
}

export function numbersOf(row: Raw): AdsNumbers {
  const gasto = numberOf(row.spend);
  const compras = actionOf(row.actions, ACTION.compras);
  const valorCompras = actionOf(row.action_values, ACTION.compras);
  const conversas = actionOf(row.actions, ACTION.conversas);
  return {
    gasto,
    impressoes: numberOf(row.impressions),
    alcance: numberOf(row.reach),
    cliques: numberOf(row.clicks),
    cliquesNoLink: numberOf(row.inline_link_clicks),
    ctr: numberOf(row.ctr),
    custoPorClique: numberOf(row.cpc),
    visitas: actionOf(row.actions, ACTION.visitas),
    carrinhos: actionOf(row.actions, ACTION.carrinhos),
    checkouts: actionOf(row.actions, ACTION.checkouts),
    compras,
    conversas,
    custoPorConversa: gasto !== null && conversas ? gasto / conversas : null,
    valorCompras,
    custoPorCompra: gasto !== null && compras ? gasto / compras : null,
    roas: valorCompras !== null && gasto ? valorCompras / gasto : null
  };
}

export function metaAdsProvider(fetchImpl: typeof fetch = fetch): AdsProvider {
  const call = metaCall(fetchImpl);

  const get = async (path: string, token: string, params: Record<string, string>): Promise<Raw> => {
    const body = await call('GET', `${ADS_API_VERSION}/${path}`, token, params);
    if (!isObject(body)) throw new ApiError('A Meta respondeu algo que o painel não entendeu. Tente de novo em instantes.', 502);
    return body;
  };

  const insights = (token: string, adAccountId: string, level: keyof typeof LEVEL_FIELDS, range: DateRange, after?: string, extra: Record<string, string> = {}) =>
    get(`act_${encodeURIComponent(adAccountId)}/insights`, token, {
      level,
      fields: LEVEL_FIELDS[level],
      time_range: JSON.stringify({ since: range.desde, until: range.ate }),
      // Os mesmos critérios de atribuição do Gerenciador de Anúncios
      use_unified_attribution_setting: 'true',
      limit: String(PAGE_SIZE),
      ...(after ? { after } : {}),
      ...extra
    });

  return {
    async lerConta(token, adAccountId) {
      const body = await get(`act_${encodeURIComponent(adAccountId)}`, token, { fields: 'name,currency,timezone_name,account_status' });
      const moeda = textOf(body.currency);
      if (!moeda) throw new ApiError('A Meta não devolveu os dados da conta de anúncios. Confira o ID.', 502);
      return {
        nome: textOf(body.name) ?? `act_${adAccountId}`,
        moeda,
        fuso: textOf(body.timezone_name) ?? 'America/Sao_Paulo',
        ativa: numberOf(body.account_status) === ACTIVE_ACCOUNT
      };
    },

    async lerTotais(token, adAccountId, range) {
      const [row] = listOf((await insights(token, adAccountId, 'account', range)).data);
      return row ? numbersOf(row) : null;
    },

    async lerLinhas(token, adAccountId, level, range) {
      const linhas: AdsRow[] = [];
      let after: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const body = await insights(token, adAccountId, level, range, after);
        for (const row of listOf(body.data)) {
          const id = textOf(level === 'ad' ? row.ad_id : row.campaign_id);
          if (!id) continue;
          linhas.push({
            id,
            nome: textOf(level === 'ad' ? row.ad_name : row.campaign_name) ?? id,
            campanha: level === 'ad' ? textOf(row.campaign_name) : null,
            ...numbersOf(row)
          });
        }
        const paging = isObject(body.paging) ? body.paging : {};
        const cursors = isObject(paging.cursors) ? paging.cursors : {};
        after = paging.next ? (textOf(cursors.after) ?? undefined) : undefined;
        if (!after) break;
      }
      // O que gastou mais vem primeiro
      linhas.sort((a, b) => (b.gasto ?? 0) - (a.gasto ?? 0));
      return { linhas, cortado: after !== undefined };
    },

    async lerDias(token, adAccountId, range) {
      // Até 90 dias cabem em uma página de 200
      const body = await insights(token, adAccountId, 'account', range, undefined, { time_increment: '1' });
      return listOf(body.data).flatMap((row) => {
        const dia = textOf(row.date_start);
        return dia ? [{ dia, ...numbersOf(row) }] : [];
      });
    },

    async lerPixel(token, pixelId) {
      const body = await get(encodeURIComponent(pixelId), token, { fields: 'name,last_fired_time' });
      return { nome: textOf(body.name), ultimoEvento: textOf(body.last_fired_time) };
    },

    async lerEventosDoPixel(token, pixelId, desde, ate) {
      const body = await get(`${encodeURIComponent(pixelId)}/stats`, token, {
        aggregation: 'event_total_counts',
        start_time: String(Math.floor(desde.getTime() / 1000)),
        end_time: String(Math.floor(ate.getTime() / 1000))
      });
      const totals = new Map<string, number>();
      let items = 0;
      for (const bucket of listOf(body.data)) {
        for (const item of listOf(bucket.data)) {
          items++;
          const name = textOf(item.value) ?? textOf(item.event);
          const count = numberOf(item.count);
          if (name && count !== null) totals.set(name, (totals.get(name) ?? 0) + count);
        }
      }
      // Veio dado mas em outro formato: melhor dizer que não deu para ler do que mostrar "nenhum evento"
      if (items > 0 && totals.size === 0) throw new ApiError('A Meta devolveu os eventos do Pixel em um formato que o painel não entendeu.', 502);
      return [...totals].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total);
    },

    async lerPermissoes(token) {
      const body = await get('me/permissions', token, {});
      return listOf(body.data)
        .filter((item) => item.status === 'granted')
        .map((item) => textOf(item.permission))
        .filter((name): name is string => name !== null);
    }
  };
}
