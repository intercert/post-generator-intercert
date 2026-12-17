// Textos da tela Equipe: funções puras (sem React), para a tela e os testes dizerem as mesmas palavras.
import { formatPercent } from '@/lib/format-number';
import { formatUsd } from '@/lib/ai/usage-view';

/** Custo em micro-dólares para a tela; null vira "Sem dado" (nunca zero inventado). */
export function formatMicroUsd(micro: number | null): string {
  return formatUsd(micro === null ? null : micro / 1_000_000);
}

/** Taxa de recusa para a tela; null (menos de 5 decisões) vira "Poucos dados". */
export function formatRefusal(rate: number | null): string {
  return rate === null ? 'Poucos dados' : formatPercent(rate);
}

/** "agora há pouco", "há 3 h", "ontem", "há 5 dias"; sem sinal de trabalho, "Sem atividade". */
export function formatLastActivity(iso: string | null, now: Date): string {
  if (iso === null) return 'Sem atividade';
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 5) return 'Agora há pouco';
  if (minutes < 60) return `Há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ontem';
  return `Há ${days} dias`;
}

/** Data e hora curtas de um instante em ISO, no fuso de São Paulo: "16/12, 09:30". */
export function formatWhen(iso: string): string {
  const fmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const get = (type: string): string => fmt.formatToParts(new Date(iso)).find((p) => p.type === type)?.value ?? '';
  return `${get('day')}/${get('month')}, ${get('hour')}:${get('minute')}`;
}

/** "1 tarefa" / "3 tarefas". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
