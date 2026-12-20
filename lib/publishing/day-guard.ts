// Regras entre o post do dia e a publicação agendada dele. O agendamento guarda uma cópia da legenda e da imagem, então
// apagar o post precisa cancelá-lo, e regravar o post precisa ser recusado enquanto ele existir. O banco entra por
// parâmetro (o cliente do Prisma ou uma transação dele), para os testes rodarem sem banco.
import { ApiError } from '@/lib/api-error';

/** Publicações que ainda vão (ou podem) ir ao ar com a cópia do post. */
export const ACTIVE_ESTADOS: Array<'agendada' | 'publicando'> = ['agendada', 'publicando'];

export const PUBLISHING_NOW = 'Este post está sendo publicado no Instagram agora. Espere terminar antes de apagar ou mudar.';
export const SCHEDULED_LOCK = 'Este post está agendado e o agendamento usa uma cópia dele. Cancele o agendamento antes de gerar, salvar ou editar de novo.';
export const SCHEDULED_MARK = 'Este post está agendado e o painel ainda vai publicá-lo. Cancele o agendamento antes de marcar como postado.';

interface DayKey {
  workspaceId: string;
  date: string;
  slot: number;
}

export interface PublicationLookup {
  publication: {
    findFirst(args: { where: DayKey & { estado: { in: Array<'agendada' | 'publicando'> } }; select: { estado: true } }): PromiseLike<{ estado: string } | null>;
  };
}

export interface ReleaseDb extends PublicationLookup {
  publication: PublicationLookup['publication'] & {
    updateMany(args: { where: DayKey & { estado: 'agendada' }; data: { estado: 'aprovada'; agendadaPara: null } }): PromiseLike<{ count: number }>;
  };
}

/** Recusa (409) regravar o post que tem publicação agendada ou em andamento. */
export async function assertPostUnlocked(db: PublicationLookup, { workspaceId, date, slot }: DayKey): Promise<void> {
  const active = await db.publication.findFirst({ where: { workspaceId, date, slot, estado: { in: ACTIVE_ESTADOS } }, select: { estado: true } });
  if (active) throw new ApiError(active.estado === 'publicando' ? PUBLISHING_NOW : SCHEDULED_LOCK, 409);
}

/**
 * A situação que o calendário pode gravar. Com agendamento ativo o dia continua "agendado", e marcar como "postado"
 * à mão é recusado (409): o painel ainda publicaria o post.
 */
export async function guardedStatus<S extends string>(db: PublicationLookup, { workspaceId, date, slot }: DayKey, status: S): Promise<S | 'agendado'> {
  const active = await db.publication.findFirst({ where: { workspaceId, date, slot, estado: { in: ACTIVE_ESTADOS } }, select: { estado: true } });
  if (!active) return status;
  if (status === 'postado') throw new ApiError(active.estado === 'publicando' ? PUBLISHING_NOW : SCHEDULED_MARK, 409);
  return 'agendado';
}

/**
 * Cancela o agendamento do post antes de apagá-lo e devolve quantos cancelou. Se ele já está sendo publicado, recusa
 * (409). Chame dentro da mesma transação que apaga: a recusa desfaz tudo, e o job não consegue reservar no meio.
 */
export async function cancelSchedulesOfDay(db: ReleaseDb, { workspaceId, date, slot }: DayKey): Promise<number> {
  // Primeiro cancela (trava as linhas), depois confere se o job já tinha reservado alguma
  const { count } = await db.publication.updateMany({ where: { workspaceId, date, slot, estado: 'agendada' }, data: { estado: 'aprovada', agendadaPara: null } });
  const publishing = await db.publication.findFirst({ where: { workspaceId, date, slot, estado: { in: ['publicando'] } }, select: { estado: true } });
  if (publishing) throw new ApiError(PUBLISHING_NOW, 409);
  return count;
}
