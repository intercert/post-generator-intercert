// O que vende: soma cliques, contatos, vendas e valor por publicação (ou peça, anúncio, link avulso). Puro. O que não dá
// para saber fica nulo ("Sem dado"), nunca zero.
import type { CaptureRepo, LinkLead, SiteSale } from '@/lib/capture/repo';
import { LINK_ORIGIN_LABEL, type ResultRow, type TrackedLink } from '@/lib/capture/types';

type Link = Pick<TrackedLink, 'id' | 'titulo' | 'origem' | 'destino' | 'date' | 'slot' | 'funnelId' | 'pieceId' | 'cliques'>;

function keyOf(link: Link): string {
  if ((link.origem === 'post' || link.origem === 'story') && link.date) return `${link.origem}:${link.date}:${link.slot ?? 1}`;
  if (link.origem === 'funil' && link.pieceId) return `funil:${link.funnelId}:${link.pieceId}`;
  return `link:${link.id}`;
}

export function summarizeResults(links: readonly Link[], leads: readonly LinkLead[], media: readonly { mediaRowId: string; date: string; slot: number }[] = [], sales: readonly SiteSale[] = []): ResultRow[] {
  const groups = new Map<string, Link[]>();
  for (const link of links) {
    const key = keyOf(link);
    groups.set(key, [...(groups.get(key) ?? []), link]);
  }
  const rows = [...groups].map(([chave, group]): ResultRow => {
    const first = group[0]!;
    const ids = new Set(group.map((l) => l.id));
    const own = leads.filter((l) => ids.has(l.linkId));
    // Direto para o WhatsApp o sistema só conta o clique: sem contato ligado à mão, não se sabe quem chamou
    // Direto para o site também não há contato; a venda só aparece se o site avisar
    const unknown = own.length === 0 && group.every((l) => l.destino === 'whatsapp' || l.destino === 'site');
    const bought = sales.filter((s) => ids.has(s.linkId));
    const sold = own.filter((l) => l.estagio === 'ganho');
    const values = [...sold, ...bought].flatMap((l) => (l.valorCentavos === null ? [] : [l.valorCentavos]));
    return {
      chave,
      titulo: first.titulo,
      origem: first.origem,
      date: first.date,
      slot: first.slot,
      cliques: group.reduce((n, l) => n + l.cliques, 0),
      contatos: unknown ? null : own.length,
      vendas: unknown && bought.length === 0 ? null : sold.length + bought.length,
      valorCentavos: values.length ? values.reduce((a, b) => a + b, 0) : null,
      mediaRowIds: first.origem === 'post' && first.date ? media.filter((m) => m.date === first.date && m.slot === (first.slot ?? 1)).map((m) => m.mediaRowId) : []
    };
  });
  return rows.sort((a, b) => (b.vendas ?? 0) - (a.vendas ?? 0) || (b.valorCentavos ?? 0) - (a.valorCentavos ?? 0) || (b.contatos ?? 0) - (a.contatos ?? 0) || b.cliques - a.cliques);
}

export async function loadResults(repo: CaptureRepo, workspaceId: string): Promise<ResultRow[]> {
  const [links, leads, media, sales] = await Promise.all([repo.list(workspaceId), repo.linkLeads(workspaceId), repo.publishedMedia(workspaceId), repo.siteSales(workspaceId)]);
  return summarizeResults(links, leads, media, sales);
}

export const SALES_LINES_LIMIT = 10;

/** As linhas que o Estrategista lê: só o que trouxe contato ou venda, sem nome nem dado de ninguém. */
export function salesLines(rows: readonly ResultRow[]): string[] {
  return rows
    .filter((r) => (r.contatos ?? 0) > 0 || (r.vendas ?? 0) > 0)
    .slice(0, SALES_LINES_LIMIT)
    .map((r) => {
      const valor = r.valorCentavos === null ? 'valor não informado' : `R$ ${(r.valorCentavos / 100).toFixed(2).replace('.', ',')}`;
      const quando = r.date ? ` de ${r.date}` : '';
      return `${LINK_ORIGIN_LABEL[r.origem]}${quando}: "${r.titulo.replace(/\s+/g, ' ')}" (${r.cliques} cliques, ${r.contatos ?? 'sem dado de'} contatos, ${r.vendas} vendas, ${valor})`;
    });
}
