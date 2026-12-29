// O plano de publicação e as contas de data e hora de São Paulo. Sem imports de servidor (nada de banco, token nem
// Meta): a tela da caixa de Aprovações e o núcleo do Gerente de publicação usam o mesmo arquivo.
import { isValidDate, type Slot } from '@/lib/calendar';

/** São Paulo não tem horário de verão desde 2019: o desvio é fixo de 3 horas. */
export const SAO_PAULO_OFFSET_H = 3;

/** O plano que a tarefa `publicacao` guarda em `AgentTask.output`. */
export interface PublicationPlan {
  date: string;
  slot: Slot;
  /** Quando publicar: ISO 8601 no fuso de São Paulo (por exemplo `2026-12-18T12:00:00-03:00`). */
  quando: string;
  /** Uma frase em português que explica a escolha. */
  motivo: string;
  /** Presente (true) quando o post é um story. Planos sem o campo são de feed. */
  story?: boolean;
}

/** O dia (YYYY-MM-DD) de São Paulo em que o instante cai. */
export function saoPauloDay(date: Date): string {
  return new Date(date.getTime() - SAO_PAULO_OFFSET_H * 3_600_000).toISOString().slice(0, 10);
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** O instante em que é `hour`:00 em São Paulo no dia `day`. */
export function instantOf(day: string, hour: number): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour + SAO_PAULO_OFFSET_H));
}

/** `2026-12-18T12:00:00-03:00` para a hora cheia de um dia de São Paulo. */
export function isoSaoPaulo(day: string, hour: number): string {
  return `${day}T${String(hour).padStart(2, '0')}:00:00-03:00`;
}

/** Segunda = 0 ... domingo = 6, como as linhas do mapa de atividade. */
export function weekdayIndex(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** "18/12 às 12h" (ou "18/12 às 12h30"), no horário de São Paulo. Vazio se o texto não for uma data. */
export function formatQuando(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const local = new Date(ms - SAO_PAULO_OFFSET_H * 3_600_000);
  const dd = String(local.getUTCDate()).padStart(2, '0');
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0');
  const minutes = local.getUTCMinutes();
  return `${dd}/${mm} às ${local.getUTCHours()}h${minutes > 0 ? String(minutes).padStart(2, '0') : ''}`;
}

/** Valor de um campo `datetime-local` ("2026-12-18T12:00") para o ISO de São Paulo; null se não for válido. */
export function quandoFromLocalInput(value: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m || !isValidDate(m[1])) return null;
  const hour = Number(m[2]);
  const minute = Number(m[3]);
  if (hour > 23 || minute > 59) return null;
  return `${m[1]}T${m[2]}:${m[3]}:00-03:00`;
}

/** O ISO de São Paulo para o valor de um campo `datetime-local`. */
export function localInputFromQuando(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms - SAO_PAULO_OFFSET_H * 3_600_000).toISOString().slice(0, 16);
}

/** Lê um plano guardado em `output`; null se faltar algo ou estiver fora do formato. Tolerante, como o resto da caixa. */
export function readPlan(output: unknown): PublicationPlan | null {
  if (typeof output !== 'object' || output === null || Array.isArray(output)) return null;
  const o = output as Record<string, unknown>;
  const slot = o.slot === 1 || o.slot === 2 ? o.slot : null;
  const quando = typeof o.quando === 'string' && Number.isFinite(Date.parse(o.quando)) ? o.quando : null;
  if (!isValidDate(o.date) || !slot || !quando) return null;
  return { date: o.date, slot, quando, motivo: typeof o.motivo === 'string' ? o.motivo.trim() : '', ...(o.story === true ? { story: true } : {}) };
}
