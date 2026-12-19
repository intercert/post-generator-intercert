// Preço das IAs para estimar o custo de cada chamada (OKR-4). Puro: sem Next, sem banco, sem rede.
//
// ATENÇÃO: todos os valores abaixo são ESTIMATIVAS escritas à mão, não leitura da fatura. Confira na página de preços
// de cada provedor e edite aqui quando mudar: é o único lugar. O que não está na tabela fica sem custo (null) e a tela
// mostra "Sem dado"; nunca entra um zero inventado.
import type { ProviderId } from '@/lib/ai-clients';

/** Dólares por 1 milhão de tokens. */
export interface TokenPrice {
  input: number;
  output: number;
}

/** ESTIMATIVA: preço de texto por modelo (US$ por 1 milhão de tokens). Edite aqui. */
export const TEXT_PRICES_USD_PER_MILLION: Readonly<Record<string, TokenPrice>> = {
  // OpenAI (estimativa; conferir em openai.com/api/pricing)
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10 },
  // Anthropic (estimativa para a classe Sonnet; conferir em anthropic.com/pricing)
  'claude-sonnet-5-5': { input: 3, output: 15 },
  // Google Gemini (estimativa; conferir em ai.google.dev/pricing)
  'gemini-3.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-3.5-flash': { input: 0.3, output: 2.5 },
  'gemini-3.1-flash-lite': { input: 0.1, output: 0.4 },
  // Modelos da análise de marca (lib/ref-art e app/api/analyze), também estimativa
  'gemini-3.7-flash': { input: 0.3, output: 2.5 },
  'gemini-flash-latest': { input: 0.3, output: 2.5 },
  'gemini-3-flash-preview': { input: 0.3, output: 2.5 }
};

/** ESTIMATIVA: custo de UMA imagem por modelo (US$). Edite aqui. Imagem não é cobrada por token nesta conta. */
export const IMAGE_PRICES_USD: Readonly<Record<string, number>> = {
  // DALL-E 3 padrão: ~US$ 0,04 em 1024×1024; os tamanhos 1024×1792 custam ~US$ 0,08 (usamos o menor)
  'dall-e-3': 0.04,
  'gemini-nano-banana-2.1': 0.04,
  'gemini-3.1-flash-image': 0.04
};

/** ESTIMATIVA: custo por imagem de um provedor quando o modelo não está na tabela acima (US$). */
export const IMAGE_PRICE_BY_PROVIDER_USD: Readonly<Partial<Record<ProviderId, number>>> = {
  openai: 0.04,
  gemini: 0.04
};

/** ESTIMATIVA: custo de UMA busca na web por provedor (US$), cobrada além dos tokens. Edite aqui. */
export const SEARCH_PRICE_USD: Readonly<Record<ProviderId, number>> = {
  openai: 0.01,
  claude: 0.01,
  gemini: 0.014
};

/** Custo estimado de `count` buscas, em US$. */
export function estimateSearchCostUsd(provider: ProviderId, count: number): number {
  return SEARCH_PRICE_USD[provider] * Math.max(0, count);
}

const MICRO = 1_000_000;

const isCount = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/** Custo estimado de uma chamada de texto, em US$. Null quando o modelo ou os tokens são desconhecidos. */
export function estimateCostUsd(model: string, inputTokens: number | null | undefined, outputTokens: number | null | undefined): number | null {
  const price = Object.hasOwn(TEXT_PRICES_USD_PER_MILLION, model) ? TEXT_PRICES_USD_PER_MILLION[model] : undefined;
  if (!price || !isCount(inputTokens) || !isCount(outputTokens)) return null;
  return (inputTokens * price.input + outputTokens * price.output) / MICRO;
}

/** Custo estimado de `count` imagens, em US$. Null quando nem o modelo nem o provedor têm preço. */
export function estimateImageCostUsd(provider: ProviderId, model: string, count = 1): number | null {
  if (!Number.isInteger(count) || count < 1) return null;
  const perImage = Object.hasOwn(IMAGE_PRICES_USD, model) ? IMAGE_PRICES_USD[model] : IMAGE_PRICE_BY_PROVIDER_USD[provider];
  return typeof perImage === 'number' ? perImage * count : null;
}

/** US$ → micro-dólares inteiros (o que o banco guarda). Null continua null. */
export function toMicroUsd(usd: number | null): number | null {
  return usd === null || !Number.isFinite(usd) ? null : Math.round(usd * MICRO);
}

/** Micro-dólares → US$. */
export function fromMicroUsd(micro: number): number {
  return micro / MICRO;
}
