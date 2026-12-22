// Regras da configuração de anúncios de uma empresa. Sem Next e sem Prisma: o repositório entra por parâmetro.
import { ApiError } from '@/lib/api-error';
import type { AdsConfig } from '@/lib/ads/types';

export interface AdsConfigRepo {
  find(workspaceId: string): Promise<AdsConfig | null>;
  save(workspaceId: string, config: AdsConfig): Promise<AdsConfig>;
}

const ID = /^\d{5,25}$/;

/** IDs vindos do formulário. A conta aceita "123..." ou "act_123..."; o Pixel é opcional. */
export function parseAdsConfig(body: Record<string, unknown>): AdsConfig {
  const clean = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, '') : '');
  const adAccountId = clean(body.adAccountId).replace(/^act_/i, '');
  const pixelId = clean(body.pixelId);
  if (!ID.test(adAccountId)) {
    throw new ApiError('O ID da conta de anúncios tem só números (com ou sem "act_" na frente). Confira o que foi colado.', 400);
  }
  if (pixelId && !ID.test(pixelId)) {
    throw new ApiError('O ID do Pixel tem só números. Confira o que foi colado ou deixe em branco.', 400);
  }
  return { adAccountId, pixelId: pixelId || null };
}
