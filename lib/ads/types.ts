// Formas dos resultados dos anúncios da Meta que vão ao navegador. Sem imports de servidor e sem token.

export const ADS_PERIODS = ['hoje', '7d', '30d', '90d'] as const;
export type AdsPeriod = (typeof ADS_PERIODS)[number];

export const ADS_PERIOD_LABEL: Record<AdsPeriod, string> = { hoje: 'Hoje', '7d': '7 dias', '30d': '30 dias', '90d': '90 dias' };

/** Configuração da empresa: qual conta de anúncios e qual Pixel ler. Não são segredos. */
export interface AdsConfig {
  /** Só os dígitos, sem o "act_". */
  adAccountId: string;
  pixelId: string | null;
}

/** Números de uma linha (conta, campanha ou anúncio). `null` = a Meta não informou; nunca vira zero. */
export interface AdsNumbers {
  gasto: number | null;
  impressoes: number | null;
  alcance: number | null;
  cliques: number | null;
  cliquesNoLink: number | null;
  /** Em porcentagem, como a Meta manda (1.5 = 1,5%). */
  ctr: number | null;
  custoPorClique: number | null;
  visitas: number | null;
  carrinhos: number | null;
  checkouts: number | null;
  compras: number | null;
  /** Conversas iniciadas no WhatsApp, Direct ou Messenger a partir do anúncio. */
  conversas: number | null;
  /** Calculado pelo painel: gasto ÷ conversas. */
  custoPorConversa: number | null;
  valorCompras: number | null;
  /** Calculado pelo painel: gasto ÷ compras. */
  custoPorCompra: number | null;
  /** Calculado pelo painel: valor das compras ÷ gasto. */
  roas: number | null;
}

export interface AdsRow extends AdsNumbers {
  id: string;
  nome: string;
  /** Só nas linhas de anúncio. */
  campanha: string | null;
}

/** Um dia do período (YYYY-MM-DD no fuso da conta). Dia sem anúncio vem todo nulo. */
export interface AdsDay extends AdsNumbers {
  dia: string;
}

export interface AdsAccount {
  nome: string;
  /** Código ISO, por exemplo BRL. */
  moeda: string;
  fuso: string;
  /** Falso quando a Meta diz que a conta de anúncios não está ativa. */
  ativa: boolean;
}

export interface PixelEvent {
  nome: string;
  total: number;
}

export type AdsPixel =
  | { estado: 'sem-pixel' }
  | { estado: 'sem-permissao'; mensagem: string }
  | { estado: 'erro'; mensagem: string }
  | { estado: 'ok'; nome: string | null; ultimoEvento: string | null; desde: string; ate: string; eventos: PixelEvent[] };

export type AdsReport =
  /** Nenhum token da Meta guardado (o Instagram não está conectado). */
  | { estado: 'sem-token' }
  | { estado: 'sem-configuracao' }
  | { estado: 'token-recusado'; mensagem: string }
  /** `temAdsRead` é nulo quando não deu para perguntar à Meta. */
  | { estado: 'sem-permissao'; mensagem: string; temAdsRead: boolean | null; permissoes: string[] | null; config: AdsConfig }
  | { estado: 'limite'; mensagem: string }
  | { estado: 'erro'; mensagem: string; config: AdsConfig }
  | {
      estado: 'ok';
      config: AdsConfig;
      conta: AdsAccount;
      desde: string;
      ate: string;
      /** Nulo quando não houve nenhum dado de anúncio no período. */
      totais: AdsNumbers | null;
      /** Um item por dia do período, em ordem. */
      dias: AdsDay[];
      campanhas: AdsRow[];
      anuncios: AdsRow[];
      /** A lista passou do limite de páginas e veio incompleta. */
      cortado: boolean;
      pixel: AdsPixel;
    };
