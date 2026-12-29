// Quais dias do calendário nasceram de uma aprovação: só a sugestão da pauta vira um dia para preparar (o texto de um
// post e a arte dos outros agentes têm o caminho deles, com o custo mostrado antes).
import type { Slot } from '@/lib/calendar';

export interface ApprovedResult {
  id: string;
  ok?: boolean;
  estado?: string;
  href?: string | null;
}

export function approvedDays(results: ApprovedResult[]): Array<{ date: string; slot: Slot }> {
  return results.flatMap((r) => {
    if (r.ok === false || r.estado !== 'aprovada' || !r.id.startsWith('sugestao:')) return [];
    const found = /[?&]data=(\d{4}-\d{2}-\d{2})&pos=([12])\b/.exec(r.href ?? '');
    return found ? [{ date: found[1], slot: Number(found[2]) as Slot }] : [];
  });
}
