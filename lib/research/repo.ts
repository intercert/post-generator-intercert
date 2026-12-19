// Repositório das pesquisas: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Toda consulta e
// gravação leva `workspaceId` (INV-3).
import { safeUrl } from '@/lib/research/sources';
import { IDEA_KINDS, type Competitor, type ResearchIdea, type ResearchListItem, type ResearchPoint, type ResearchReport, type ResearchRequest, type ResearchSource, type ResearchView } from '@/lib/research/types';
import { clip, TITLE_MAX } from '@/lib/strategy/text';

export interface NewResearch {
  pedido: ResearchRequest;
  report: ResearchReport;
}

export interface ResearchRepo {
  list(workspaceId: string): Promise<ResearchListItem[]>;
  find(workspaceId: string, id: string): Promise<ResearchView | null>;
  create(workspaceId: string, data: NewResearch): Promise<ResearchView>;
  /** Devolve falso se a pesquisa não existe nesta empresa. */
  remove(workspaceId: string, id: string): Promise<boolean>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);

const points = (v: unknown): ResearchPoint[] => objects(v).map((p) => ({ texto: str(p.texto), fontes: numbers(p.fontes) }));

const competitor = (c: Record<string, unknown>): Competitor => {
  const site = safeUrl(c.site);
  return {
    nome: str(c.nome),
    ...(site ? { site } : {}),
    oferta: str(c.oferta),
    ...(str(c.preco) ? { preco: str(c.preco) } : {}),
    fortes: strings(c.fortes),
    fracos: strings(c.fracos),
    divulgacao: str(c.divulgacao),
    fontes: numbers(c.fontes)
  };
};

/** Lê o JSON gravado sem confiar nele: campo ruim vira vazio e fonte sem endereço http/https sai. */
export function readReport(value: unknown): ResearchReport {
  const r = isObj(value) ? value : {};
  const fontes: ResearchSource[] = objects(r.fontes).flatMap((f) => {
    const url = safeUrl(f.url);
    return url && typeof f.n === 'number' ? [{ n: f.n, titulo: str(f.titulo) || url, url }] : [];
  });
  return {
    titulo: str(r.titulo),
    resumo: str(r.resumo),
    panorama: points(r.panorama),
    concorrentes: objects(r.concorrentes).map(competitor),
    oportunidades: points(r.oportunidades),
    ameacas: points(r.ameacas),
    palavrasChave: objects(r.palavrasChave).map((k) => ({ termo: str(k.termo), intencao: str(k.intencao), uso: str(k.uso), fontes: numbers(k.fontes) })),
    ideias: objects(r.ideias).map((i) => ({
      tipo: (IDEA_KINDS as readonly unknown[]).includes(i.tipo) ? (i.tipo as ResearchIdea['tipo']) : 'conteudo',
      titulo: str(i.titulo),
      descricao: str(i.descricao),
      objetivo: str(i.objetivo)
    })),
    fontes,
    avisos: strings(r.avisos)
  };
}

function readRequest(value: unknown): ResearchRequest {
  const r = isObj(value) ? value : {};
  return {
    pergunta: str(r.pergunta),
    ...(str(r.concorrentes) ? { concorrentes: str(r.concorrentes) } : {}),
    ...(str(r.regiao) ? { regiao: str(r.regiao) } : {}),
    ...(str(r.palavrasChave) ? { palavrasChave: str(r.palavrasChave) } : {})
  };
}

interface Row {
  id: string;
  titulo: string;
  pedido: unknown;
  relatorio: unknown;
  createdAt: Date;
}

const viewOf = (row: Row): ResearchView => ({
  ...readReport(row.relatorio),
  titulo: row.titulo,
  id: row.id,
  pedido: readRequest(row.pedido),
  createdAt: row.createdAt.toISOString()
});

const listItemOf = (v: ResearchView): ResearchListItem => ({ id: v.id, titulo: v.titulo, fontes: v.fontes.length, createdAt: v.createdAt });

/** O repositório de verdade. O banco só é importado quando um método é chamado. */
export function prismaResearchRepo(): ResearchRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).marketResearch.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map((r) => listItemOf(viewOf(r)));
    },
    async find(workspaceId, id) {
      const row = await (await db()).marketResearch.findFirst({ where: { id, workspaceId } });
      return row ? viewOf(row) : null;
    },
    async create(workspaceId, data) {
      const row = await (await db()).marketResearch.create({
        data: {
          workspaceId,
          titulo: clip(data.report.titulo, TITLE_MAX),
          pedido: data.pedido as unknown as object,
          relatorio: data.report as unknown as object
        }
      });
      return viewOf(row);
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).marketResearch.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

/** Em memória, com a mesma regra por empresa. */
export function memoryResearchRepo(): ResearchRepo {
  const items = new Map<string, { workspaceId: string; view: ResearchView }>();
  let seq = 0;
  const get = (ws: string, id: string) => {
    const item = items.get(id);
    return item && item.workspaceId === ws ? item.view : null;
  };
  return {
    async list(ws) {
      return [...items.values()].filter((i) => i.workspaceId === ws).map((i) => listItemOf(i.view)).reverse();
    },
    async find(ws, id) {
      return get(ws, id);
    },
    async create(ws, data) {
      const id = `pes_${++seq}`;
      const view: ResearchView = { ...data.report, id, pedido: data.pedido, createdAt: new Date(0).toISOString() };
      items.set(id, { workspaceId: ws, view });
      return view;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    }
  };
}
