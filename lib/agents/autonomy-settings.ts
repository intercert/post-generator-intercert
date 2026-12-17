// A autonomia por agente: quanto o dono quer ser consultado (`AgentSetting`). Puro: o repositório entra por parâmetro.
// Sem linha o agente vale `sempre_pedir` e `ativo`. A regra fixa (AD-8) vem de `needsApproval` em `autonomy.ts`: o que
// vira texto/arte para publicar ou entra no calendário sempre espera o dono, em qualquer nível, e aqui isso só aparece
// como informação, nunca como opção.
import { ApiError } from '@/lib/api-error';
import { needsApproval, parseAutonomy } from '@/lib/agents/autonomy';
import { TASK_KIND_LABEL } from '@/lib/agents/inbox-view';
import { isAgentId, ROSTER, type AgentId } from '@/lib/agents/roster';
import { AUTONOMY_LABEL, AUTONOMY_LEVELS, TASK_KINDS, type AutonomyLevel, type TaskKind } from '@/lib/agents/task-types';

/** Uma linha de `AgentSetting`. */
export interface SettingRow {
  agent: string;
  autonomia: string;
  ativo: boolean;
}

export interface SettingRepo {
  list(workspaceId: string): Promise<SettingRow[]>;
  upsert(workspaceId: string, agent: AgentId, data: { autonomia?: AutonomyLevel; ativo?: boolean }): Promise<SettingRow>;
}

export interface AgentAutonomy {
  agente: AgentId;
  nome: string;
  papel: string;
  /** Só os agentes que já trabalham (`ativo` no elenco) podem ser configurados. */
  configuravel: boolean;
  autonomia: AutonomyLevel;
  autonomiaRotulo: string;
  /** O agente roda sozinho; desligado, só roda quando o dono pede. */
  ativo: boolean;
  /** Não há linha gravada: os valores são os padrão. */
  padrao: boolean;
}

/** Os tipos que esperam o dono em qualquer nível, tirados de `needsApproval` (a regra mora lá, não aqui). */
export const ALWAYS_ASK_KINDS: readonly TaskKind[] = TASK_KINDS.filter((k) => needsApproval('pedir_so_o_importante', k));

const FIXED_NAMES = ALWAYS_ASK_KINDS.map((k, i) => (i === 0 ? TASK_KIND_LABEL[k] : TASK_KIND_LABEL[k].toLowerCase()));
export const FIXED_RULE_TEXT = `${FIXED_NAMES.length > 1 ? `${FIXED_NAMES.slice(0, -1).join(', ')} e ${FIXED_NAMES[FIXED_NAMES.length - 1]}` : FIXED_NAMES[0]} sempre esperam a sua decisão, em qualquer nível. Nenhum agente aprova nem publica por conta própria.`;

export interface AutonomyResponse {
  agentes: AgentAutonomy[];
  regraFixa: { tipos: TaskKind[]; texto: string };
  niveis: Array<{ id: AutonomyLevel; rotulo: string }>;
}

/** Todo o elenco, na ordem dele, com o que está gravado ou o padrão. */
export function buildAutonomy(rows: readonly SettingRow[]): AgentAutonomy[] {
  return ROSTER.map((agent) => {
    const row = rows.find((r) => r.agent === agent.id);
    const autonomia = parseAutonomy(row?.autonomia);
    return {
      agente: agent.id,
      nome: agent.nome,
      papel: agent.papel,
      configuravel: agent.situacao === 'ativo',
      autonomia,
      autonomiaRotulo: AUTONOMY_LABEL[autonomia],
      ativo: row?.ativo ?? true,
      padrao: !row
    };
  });
}

export function autonomyResponse(rows: readonly SettingRow[]): AutonomyResponse {
  return {
    agentes: buildAutonomy(rows),
    regraFixa: { tipos: [...ALWAYS_ASK_KINDS], texto: FIXED_RULE_TEXT },
    niveis: AUTONOMY_LEVELS.map((id) => ({ id, rotulo: AUTONOMY_LABEL[id] }))
  };
}

export interface AutonomyUpdate {
  agent: AgentId;
  autonomia?: AutonomyLevel;
  ativo?: boolean;
}

/** Lê o corpo do PUT: `{ agente, autonomia?, ativo? }`. Valor fora da lista é erro (não vira o padrão em silêncio). */
export function parseAutonomyUpdate(body: Record<string, unknown>): AutonomyUpdate {
  const agent = body.agente;
  if (!isAgentId(agent)) throw new ApiError('Agente desconhecido.', 400);
  if (ROSTER.find((a) => a.id === agent)?.situacao !== 'ativo') throw new ApiError('Este agente ainda não trabalha; não há o que configurar.', 409);

  const update: AutonomyUpdate = { agent };
  if (body.autonomia !== undefined) {
    if (typeof body.autonomia !== 'string' || !(AUTONOMY_LEVELS as readonly string[]).includes(body.autonomia)) {
      throw new ApiError('Nível de autonomia inválido.', 400);
    }
    update.autonomia = parseAutonomy(body.autonomia);
  }
  if (body.ativo !== undefined) {
    if (typeof body.ativo !== 'boolean') throw new ApiError('"ativo" deve ser verdadeiro ou falso.', 400);
    update.ativo = body.ativo;
  }
  if (update.autonomia === undefined && update.ativo === undefined) throw new ApiError('Envie "autonomia" ou "ativo".', 400);
  return update;
}

export async function loadAutonomy(repo: SettingRepo, workspaceId: string): Promise<AutonomyResponse> {
  return autonomyResponse(await repo.list(workspaceId));
}

export async function saveAutonomy(repo: SettingRepo, workspaceId: string, update: AutonomyUpdate): Promise<AutonomyResponse> {
  // Só as chaves enviadas: o campo que o dono não mexeu continua como está
  await repo.upsert(workspaceId, update.agent, {
    ...(update.autonomia !== undefined ? { autonomia: update.autonomia } : {}),
    ...(update.ativo !== undefined ? { ativo: update.ativo } : {})
  });
  return loadAutonomy(repo, workspaceId);
}
