// O id de um lead vindo do endereço: texto curto e sem estranhezas; o resto é 404 (nunca chega ao banco).
import { ApiError } from '@/lib/api-error';

export const LEAD_NOT_FOUND = 'Lead não encontrado.';

export async function leadIdFrom(context: { params: Promise<{ id: string }> }): Promise<string> {
  const { id } = await context.params;
  if (!id || id.length > 64 || !/^[\w-]+$/.test(id)) throw new ApiError(LEAD_NOT_FOUND, 404);
  return id;
}
