// O aviso de venda do site: assinado com SITE_WEBHOOK_SECRET, ligado à campanha pelo código do link (`ic`). Não recebe
// nome, e-mail nem documento de quem comprou. Contrato em docs/integracao-site.md.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { isCode } from '@/lib/capture/capture';
import type { CaptureRepo } from '@/lib/capture/repo';

/** Aviso mais velho que isto é recusado, para um pedido copiado não valer para sempre. */
const TOLERANCE_MS = 5 * 60 * 1000;

export const saleSignature = (secret: string, timestamp: string, body: string): string => `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;

export function checkSignature(secret: string | undefined, timestamp: string | null, signature: string | null, body: string, now = Date.now()): void {
  if (!secret) throw new ApiError('O recebimento de vendas não está configurado.', 503);
  const seconds = Number(timestamp);
  const expected = Buffer.from(saleSignature(secret, timestamp ?? '', body));
  const given = Buffer.from(signature ?? '');
  if (!Number.isFinite(seconds) || Math.abs(now - seconds * 1000) > TOLERANCE_MS || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new ApiError('Assinatura inválida.', 401);
  }
}

export async function receiveSale(repo: CaptureRepo, raw: unknown): Promise<void> {
  const body = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const pedido = typeof body.pedido === 'string' ? body.pedido.trim() : '';
  if (!pedido || pedido.length > 80) throw new ApiError('Informe o número do pedido em "pedido".', 400);
  const link = isCode(body.ic) ? await repo.findByCode(body.ic) : null;
  if (!link) throw new ApiError('O código "ic" não é de nenhum link.', 404);
  if (body.cancelada === true) return repo.removeSale(link.workspaceId, pedido);
  const valor = body.valorCentavos;
  if (valor !== undefined && valor !== null && !(typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= 1_000_000_000)) {
    throw new ApiError('"valorCentavos" é um número inteiro, em centavos.', 400);
  }
  await repo.saveSale(link.workspaceId, { pedido, linkId: link.id, valorCentavos: typeof valor === 'number' ? valor : null });
}
