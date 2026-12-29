// Envio de um lead ao CRM: um POST genérico em JSON, assinado com HMAC-SHA256, para o endereço configurado no servidor.
// A API do CRM não é conhecida; o contrato que ele precisa aceitar está em docs/integracao-crm.md. Só envia com clique.
import { createHmac } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { LEAD_ORIGIN_LABEL, type LeadView } from '@/lib/leads/lead-types';

export const CRM_TIMEOUT_MS = 10_000;
export const SIGNATURE_HEADER = 'X-InterCert-Assinatura';
export const TIMESTAMP_HEADER = 'X-InterCert-Timestamp';

export type CrmConfig = { ok: true; url: string; secret: string } | { ok: false; motivo: string };

/** Lê `CRM_WEBHOOK_URL` (só HTTPS, sem usuário e senha no endereço) e `CRM_WEBHOOK_SECRET`. O motivo nunca repete os valores. */
export function crmConfig(env: Record<string, string | undefined> = process.env): CrmConfig {
  const url = env.CRM_WEBHOOK_URL?.trim();
  const secret = env.CRM_WEBHOOK_SECRET?.trim();
  const missing = [!url && 'CRM_WEBHOOK_URL', !secret && 'CRM_WEBHOOK_SECRET'].filter(Boolean);
  if (!url || !secret) return { ok: false, motivo: `Falta configurar o envio ao CRM no servidor: ${missing.join(' e ')}. Peça a quem cuida do sistema.` };
  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  if (!parsed || parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return { ok: false, motivo: 'O endereço do CRM (CRM_WEBHOOK_URL) precisa começar com https:// e não pode ter usuário nem senha.' };
  }
  return { ok: true, url: parsed.toString(), secret };
}

export function crmPayload(lead: LeadView, enviadoEm: Date, reenvio: boolean) {
  return {
    versao: 1,
    evento: 'lead.enviado',
    enviadoEm: enviadoEm.toISOString(),
    reenvio,
    lead: {
      id: lead.id,
      nome: lead.nome,
      contato: lead.contato,
      origem: lead.origem,
      origemRotulo: LEAD_ORIGIN_LABEL[lead.origem],
      estagio: lead.estagio,
      valorCentavos: lead.valorCentavos,
      notas: lead.notas,
      proximaAcao: lead.proximaAcao,
      proximaData: lead.proximaData,
      funnelId: lead.funnelId,
      pieceId: lead.pieceId,
      aceiteEm: lead.aceiteEm ?? null,
      criadoEm: lead.createdAt,
      atualizadoEm: lead.updatedAt
    }
  };
}

/** `sha256=<hex>` de HMAC-SHA256(segredo, `<timestamp>.<corpo>`). */
export const crmSignature = (secret: string, timestamp: string, body: string): string => `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;

/** Manda ao CRM. Só 2xx conta como recebido; redirecionamento não é seguido; a resposta não é lida. */
export async function sendToCrm(config: { url: string; secret: string }, lead: LeadView, at: Date, reenvio: boolean, fetcher: typeof fetch = fetch): Promise<void> {
  const body = JSON.stringify(crmPayload(lead, at, reenvio));
  const timestamp = String(Math.floor(at.getTime() / 1000));
  let res: Response;
  try {
    res = await fetcher(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: crmSignature(config.secret, timestamp, body) },
      body,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(CRM_TIMEOUT_MS)
    });
  } catch (error) {
    console.error('Envio ao CRM falhou:', error instanceof Error ? error.name : 'erro desconhecido');
    throw new ApiError('O CRM não respondeu. Pode ser que ele tenha recebido: confira lá antes de tentar de novo.', 502);
  }
  await res.body?.cancel().catch(() => undefined);
  if (!res.ok) {
    console.error('Envio ao CRM recusado: status', res.status);
    throw new ApiError(res.status >= 300 && res.status < 400 ? 'O CRM respondeu com um redirecionamento, que não é seguido. Avise quem cuida do sistema.' : `O CRM recusou o envio (status ${res.status}). Tente de novo; se continuar, avise quem cuida do sistema.`, 502);
  }
}
