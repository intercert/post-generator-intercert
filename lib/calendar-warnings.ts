// Avisos que o Calendário mostra antes de apagar ou sobrescrever um post, em especial quando ele está agendado.

import type { EntryStatus } from './calendar';
import type { PublicationView } from './publishing/types';

/** Publicação que ainda vai ao ar. `quando` é null se o horário não for conhecido. */
export interface PendingSchedule {
  quando: string | null;
}

/**
 * Há publicação a caminho? Vale a última publicação do dia; só quando não foi possível consultá-la
 * (`undefined`) é que a situação do calendário decide, porque "agendado" também pode ter sido marcado à mão.
 */
export function pendingSchedule(publication: PublicationView | null | undefined, status: EntryStatus | undefined): PendingSchedule | null {
  if (publication === undefined) return status === 'agendado' ? { quando: null } : null;
  if (publication?.estado !== 'agendada' && publication?.estado !== 'publicando') return null;
  return { quando: publication.agendadaPara };
}

const when = ({ quando }: PendingSchedule) =>
  quando ? ` para ${new Date(quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : '';

export function deletePostWarning(schedule: PendingSchedule | null): string {
  const base = 'Excluir o post salvo deste dia? O dia continua no calendário.';
  return schedule ? `Atenção: este post está agendado${when(schedule)}. Excluir também cancela o agendamento.\n\n${base}` : base;
}

export function removeEntryWarning(day: string, schedule: PendingSchedule | null): string {
  const base = `Excluir o post de ${day} do calendário? A arte salva também é excluída.`;
  return schedule ? `Atenção: este post está agendado${when(schedule)}. Excluir o dia também cancela o agendamento.\n\n${base}` : base;
}

export function regenerateWarning(schedule: PendingSchedule | null): string {
  const base = 'Gerar de novo? A arte e a legenda salvas deste dia serão substituídas.';
  return schedule
    ? `${base}\n\nAtenção: este post está agendado${when(schedule)} e o agendamento guarda a arte e a legenda atuais. Para publicar a nova versão, cancele o agendamento e agende de novo.`
    : base;
}
