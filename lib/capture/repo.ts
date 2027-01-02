// O repositório da captura: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Fora a busca pelo
// código (que é o que diz de quem é o link), toda consulta leva `workspaceId`.
import type { CaptureConfig, CaptureConfigEdit, LinkDestination, LinkInput, LinkOrigin, TrackedLink } from '@/lib/capture/types';
import type { LeadOrigin } from '@/lib/leads/lead-types';

export interface CapturedLead {
  nome: string;
  contato: string;
  origem: LeadOrigin;
  funnelId: string | null;
  pieceId: string | null;
  linkId: string;
  aceiteEm: Date;
  aceiteTexto: string;
}

export interface LinkLead {
  linkId: string;
  estagio: string;
  valorCentavos: number | null;
}

export interface SiteSale {
  linkId: string;
  valorCentavos: number | null;
}

export interface CaptureRepo {
  findByCode(codigo: string): Promise<TrackedLink | null>;
  list(workspaceId: string): Promise<TrackedLink[]>;
  create(workspaceId: string, codigo: string, input: LinkInput): Promise<TrackedLink>;
  update(workspaceId: string, id: string, edit: { ativo?: boolean; naBio?: boolean }): Promise<TrackedLink | null>;
  addClick(workspaceId: string, id: string): Promise<void>;
  /** A configuração da empresa; na primeira vez, cria com o código da bio dado. */
  config(workspaceId: string, newBioCode: () => string): Promise<CaptureConfig>;
  saveConfig(workspaceId: string, edit: CaptureConfigEdit, newBioCode: () => string): Promise<CaptureConfig>;
  findByBioCode(codigo: string): Promise<{ workspaceId: string } | null>;
  companyName(workspaceId: string): Promise<string | null>;
  /** Já existe um lead com este contato, por este link, desde `since`? (envio repetido) */
  hasRecentLead(workspaceId: string, linkId: string, contato: string, since: Date): Promise<boolean>;
  createLead(workspaceId: string, lead: CapturedLead): Promise<void>;
  linkLeads(workspaceId: string): Promise<LinkLead[]>;
  /** As vendas que o site avisou, por link. */
  siteSales(workspaceId: string): Promise<SiteSale[]>;
  /** Grava ou atualiza a venda pelo número do pedido (avisar duas vezes não conta duas). */
  saveSale(workspaceId: string, sale: SiteSale & { pedido: string }): Promise<void>;
  removeSale(workspaceId: string, pedido: string): Promise<void>;
  /** Contatos do formulário que o dono ainda não mexeu (estágio "novo"). */
  countNewLeads(workspaceId: string): Promise<number>;
  /** As mídias do Instagram publicadas pelo painel, com o dia e a posição do post. */
  publishedMedia(workspaceId: string): Promise<{ mediaRowId: string; date: string; slot: number }[]>;
}

interface LinkRow {
  id: string;
  workspaceId: string;
  codigo: string;
  destino: string;
  origem: string;
  titulo: string;
  date: string | null;
  slot: number | null;
  funnelId: string | null;
  pieceId: string | null;
  ativo: boolean;
  naBio: boolean;
  cliques: number;
  createdAt: Date;
  url: string | null;
}

const linkOf = (row: LinkRow): TrackedLink => ({
  id: row.id,
  workspaceId: row.workspaceId,
  codigo: row.codigo,
  destino: row.destino as LinkDestination,
  origem: row.origem as LinkOrigin,
  titulo: row.titulo,
  date: row.date,
  slot: row.slot,
  funnelId: row.funnelId,
  pieceId: row.pieceId,
  ativo: row.ativo,
  naBio: row.naBio,
  cliques: row.cliques,
  url: row.url,
  createdAt: row.createdAt.toISOString()
});

const configOf = (row: CaptureConfig): CaptureConfig => ({ bioCodigo: row.bioCodigo, whatsapp: row.whatsapp, aceiteTexto: row.aceiteTexto, politicaUrl: row.politicaUrl });

/** O repositório de verdade. Importa o banco só quando é chamado, para os testes não o carregarem. */
export async function prismaCaptureRepo(): Promise<CaptureRepo> {
  const { getPrisma } = await import('@/lib/prisma');
  const prisma = getPrisma();
  const config = async (workspaceId: string, newBioCode: () => string) =>
    configOf(await prisma.captureConfig.upsert({ where: { workspaceId }, update: {}, create: { workspaceId, bioCodigo: newBioCode() } }));

  return {
    async findByCode(codigo) {
      const row = await prisma.trackedLink.findUnique({ where: { codigo } });
      return row ? linkOf(row) : null;
    },
    async list(workspaceId) {
      return (await prisma.trackedLink.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 500 })).map(linkOf);
    },
    async create(workspaceId, codigo, input) {
      return linkOf(await prisma.trackedLink.create({ data: { workspaceId, codigo, ...input } }));
    },
    async update(workspaceId, id, edit) {
      const { count } = await prisma.trackedLink.updateMany({ where: { id, workspaceId }, data: edit });
      if (count === 0) return null;
      const row = await prisma.trackedLink.findFirst({ where: { id, workspaceId } });
      return row ? linkOf(row) : null;
    },
    async addClick(workspaceId, id) {
      await prisma.trackedLink.updateMany({ where: { id, workspaceId }, data: { cliques: { increment: 1 } } });
    },
    config,
    async saveConfig(workspaceId, edit, newBioCode) {
      await config(workspaceId, newBioCode);
      return configOf(await prisma.captureConfig.update({ where: { workspaceId }, data: edit }));
    },
    async findByBioCode(codigo) {
      return prisma.captureConfig.findUnique({ where: { bioCodigo: codigo }, select: { workspaceId: true } });
    },
    async companyName(workspaceId) {
      const { brandFromRow } = await import('@/lib/db-mappers');
      const { DEFAULT_BRAND } = await import('@/lib/brand');
      const brand = await prisma.brand.findUnique({ where: { workspaceId }, select: { profile: true } });
      const nome = brand ? brandFromRow({ profile: brand.profile, logo: '', logoClara: '' }).nome : DEFAULT_BRAND.nome;
      if (nome !== DEFAULT_BRAND.nome) return nome;
      // Sem identidade configurada, vale o nome do cliente; o nome de fábrica da empresa padrão não aparece em público
      const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { slug: true, name: true } });
      return workspace && workspace.slug !== 'default' ? workspace.name : null;
    },
    async hasRecentLead(workspaceId, linkId, contato, since) {
      return (await prisma.lead.count({ where: { workspaceId, linkId, contato, createdAt: { gte: since } } })) > 0;
    },
    async createLead(workspaceId, lead) {
      await prisma.lead.create({ data: { workspaceId, ...lead } });
    },
    async linkLeads(workspaceId) {
      const rows = await prisma.lead.findMany({ where: { workspaceId, linkId: { not: null } }, select: { linkId: true, estagio: true, valorCentavos: true } });
      return rows.flatMap((r) => (r.linkId ? [{ linkId: r.linkId, estagio: r.estagio, valorCentavos: r.valorCentavos }] : []));
    },
    async siteSales(workspaceId) {
      return prisma.siteSale.findMany({ where: { workspaceId }, select: { linkId: true, valorCentavos: true } });
    },
    async saveSale(workspaceId, { pedido, linkId, valorCentavos }) {
      await prisma.siteSale.upsert({ where: { workspaceId_pedido: { workspaceId, pedido } }, update: { linkId, valorCentavos }, create: { workspaceId, pedido, linkId, valorCentavos } });
    },
    async removeSale(workspaceId, pedido) {
      await prisma.siteSale.deleteMany({ where: { workspaceId, pedido } });
    },
    async countNewLeads(workspaceId) {
      return prisma.lead.count({ where: { workspaceId, estagio: 'novo', aceiteEm: { not: null } } });
    },
    async publishedMedia(workspaceId) {
      const media = await prisma.instagramMedia.findMany({ where: { workspaceId, publicationId: { not: null } }, select: { id: true, publicationId: true } });
      if (media.length === 0) return [];
      const publications = await prisma.publication.findMany({
        where: { workspaceId, id: { in: media.map((m) => m.publicationId!) } },
        select: { id: true, date: true, slot: true }
      });
      const byId = new Map(publications.map((p) => [p.id, p]));
      return media.flatMap((m) => {
        const p = byId.get(m.publicationId!);
        return p ? [{ mediaRowId: m.id, date: p.date, slot: p.slot }] : [];
      });
    }
  };
}

export interface MemoryCaptureRepo extends CaptureRepo {
  leads: (CapturedLead & { workspaceId: string; estagio: string; valorCentavos: number | null; createdAt: Date })[];
  names: Map<string, string>;
  media: { workspaceId: string; mediaRowId: string; date: string; slot: number }[];
}

/** Repositório em memória com a mesma regra por empresa; não precisa de banco. */
export function memoryCaptureRepo(now: () => Date = () => new Date(0)): MemoryCaptureRepo {
  const links: TrackedLink[] = [];
  const configs = new Map<string, CaptureConfig>();
  const leads: MemoryCaptureRepo['leads'] = [];
  const names = new Map<string, string>();
  const media: MemoryCaptureRepo['media'] = [];
  const sales = new Map<string, SiteSale & { workspaceId: string }>();
  let seq = 0;
  const config = async (workspaceId: string, newBioCode: () => string) => {
    const found = configs.get(workspaceId) ?? { bioCodigo: newBioCode(), whatsapp: null, aceiteTexto: null, politicaUrl: null };
    configs.set(workspaceId, found);
    return { ...found };
  };
  return {
    leads,
    names,
    media,
    async findByCode(codigo) {
      const link = links.find((l) => l.codigo === codigo);
      return link ? { ...link } : null;
    },
    async list(ws) {
      return links.filter((l) => l.workspaceId === ws).map((l) => ({ ...l })).reverse();
    },
    async create(workspaceId, codigo, input) {
      const link: TrackedLink = { ...input, id: `link_${++seq}`, workspaceId, codigo, ativo: true, cliques: 0, createdAt: now().toISOString() };
      links.push(link);
      return { ...link };
    },
    async update(ws, id, edit) {
      const link = links.find((l) => l.id === id && l.workspaceId === ws);
      if (!link) return null;
      Object.assign(link, edit);
      return { ...link };
    },
    async addClick(ws, id) {
      const link = links.find((l) => l.id === id && l.workspaceId === ws);
      if (link) link.cliques++;
    },
    config,
    async saveConfig(ws, edit, newBioCode) {
      const next = { ...(await config(ws, newBioCode)), ...edit };
      configs.set(ws, next);
      return { ...next };
    },
    async findByBioCode(codigo) {
      const found = [...configs].find(([, c]) => c.bioCodigo === codigo);
      return found ? { workspaceId: found[0] } : null;
    },
    async companyName(ws) {
      return names.get(ws) ?? null;
    },
    async hasRecentLead(ws, linkId, contato, since) {
      return leads.some((l) => l.workspaceId === ws && l.linkId === linkId && l.contato === contato && l.createdAt >= since);
    },
    async createLead(workspaceId, lead) {
      leads.push({ ...lead, workspaceId, estagio: 'novo', valorCentavos: null, createdAt: now() });
    },
    async linkLeads(ws) {
      return leads.filter((l) => l.workspaceId === ws).map(({ linkId, estagio, valorCentavos }) => ({ linkId, estagio, valorCentavos }));
    },
    async siteSales(ws) {
      return [...sales.values()].filter((s) => s.workspaceId === ws).map(({ linkId, valorCentavos }) => ({ linkId, valorCentavos }));
    },
    async saveSale(ws, { pedido, linkId, valorCentavos }) {
      sales.set(`${ws}|${pedido}`, { workspaceId: ws, linkId, valorCentavos });
    },
    async removeSale(ws, pedido) {
      sales.delete(`${ws}|${pedido}`);
    },
    async countNewLeads(ws) {
      return leads.filter((l) => l.workspaceId === ws && l.estagio === 'novo').length;
    },
    async publishedMedia(ws) {
      return media.filter((m) => m.workspaceId === ws).map(({ mediaRowId, date, slot }) => ({ mediaRowId, date, slot }));
    }
  };
}
