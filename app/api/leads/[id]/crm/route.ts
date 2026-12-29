import { NextResponse, connection } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { crmConfig, sendToCrm } from '@/lib/leads/crm';
import { LEAD_NOT_FOUND, leadIdFrom } from '@/lib/leads/lead-id';
import { prismaLeadRepo } from '@/lib/leads/lead-repo';

type Context = { params: Promise<{ id: string }> };

const ALREADY = 'Este lead já foi enviado ao CRM. Para mandar outra vez, confirme o reenvio.';

/** Se o envio está configurado (e, se não, o que falta). Nunca devolve o endereço nem o segredo. */
export async function GET() {
  await connection();
  return handle(async () => {
    const config = crmConfig();
    return NextResponse.json({ configurado: config.ok, motivo: config.ok ? null : config.motivo });
  });
}

/** Envia a ficha ao CRM: `{ reenviar?: true }`. A data é reservada antes do envio e devolvida se ele falhar. */
export async function POST(req: Request, context: Context) {
  return handle(async () => {
    const id = await leadIdFrom(context);
    const reenviar = (await jsonBody(req)).reenviar === true;
    const config = crmConfig();
    if (!config.ok) throw new ApiError(config.motivo, 503);
    const workspaceId = await currentWorkspaceId();
    const repo = await prismaLeadRepo();
    const lead = await repo.find(workspaceId, id);
    if (!lead) throw new ApiError(LEAD_NOT_FOUND, 404);
    const previous = lead.crmEnviadoEm ?? null;
    if (previous && !reenviar) throw new ApiError(ALREADY, 409);
    const at = new Date();
    if (!(await repo.swapCrmSent(workspaceId, id, previous, at.toISOString()))) throw new ApiError('Este lead já está sendo enviado. Espere um instante.', 409);
    try {
      await sendToCrm(config, lead, at, previous !== null);
    } catch (error) {
      await repo.swapCrmSent(workspaceId, id, at.toISOString(), previous);
      throw error;
    }
    return NextResponse.json({ lead: { ...lead, crmEnviadoEm: at.toISOString() } });
  });
}
