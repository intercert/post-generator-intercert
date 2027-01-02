// O que a conta de anúncios já fez, em linhas curtas para a IA. Dado que a Meta não informou não aparece.
import type { AdsReport, AdsRow } from '@/lib/ads/types';

const money = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

function line(row: AdsRow): string {
  const parts = [
    row.gasto === null ? '' : `gastou ${money(row.gasto)}`,
    row.cliquesNoLink === null ? '' : `${row.cliquesNoLink} cliques no link`,
    row.conversas === null ? '' : `${row.conversas} conversas`,
    row.compras === null ? '' : `${row.compras} compras`,
    row.custoPorCompra === null ? '' : `${money(row.custoPorCompra)} por compra`
  ].filter(Boolean);
  return `- ${row.nome.replace(/\s+/g, ' ').slice(0, 80)}: ${parts.join(', ') || 'sem números'}`;
}

export function historyText(report: AdsReport): string {
  if (report.estado !== 'ok') return '';
  return [...report.campanhas]
    .sort((a, b) => (b.gasto ?? 0) - (a.gasto ?? 0))
    .slice(0, 10)
    .map(line)
    .join('\n');
}
