// Planos de tráfego salvos: a interface, a versão sobre o Prisma e a de memória (testes). Tudo leva `workspaceId`.
import { clip, TITLE_MAX } from '@/lib/strategy/text';
import type { TrafficBrief, TrafficResult } from '@/lib/traffic/types';
import type { TrafficListItem, TrafficRates, TrafficView } from './types';

export interface NewTraffic {
  brief: TrafficBrief;
  data: TrafficResult;
  taxas: TrafficRates | null;
}

export interface TrafficRepo {
  list(workspaceId: string): Promise<TrafficListItem[]>;
  find(workspaceId: string, id: string): Promise<TrafficView | null>;
  create(workspaceId: string, data: NewTraffic): Promise<TrafficView>;
  remove(workspaceId: string, id: string): Promise<boolean>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);

export function readRates(v: unknown): TrafficRates | null {
  return isObj(v) ? { cpc: str(v.cpc).slice(0, 8), taxaContato: str(v.taxaContato).slice(0, 8), taxaVenda: str(v.taxaVenda).slice(0, 8) } : null;
}

/** Lê o JSON gravado sem confiar nele: campo ruim vira vazio. */
function viewOf(row: { id: string; titulo: string; briefing: unknown; resultado: unknown; createdAt: Date }): TrafficView {
  const b = isObj(row.briefing) ? row.briefing : {};
  const r = isObj(row.resultado) ? row.resultado : {};
  const p = isObj(r.plano) ? r.plano : {};
  return {
    id: row.id,
    titulo: row.titulo,
    createdAt: row.createdAt.toISOString(),
    brief: { anunciar: str(b.anunciar), verba: num(b.verba), preco: num(b.preco), regiao: str(b.regiao), ...(typeof b.margem === 'number' ? { margem: b.margem } : {}) },
    taxas: readRates(r.taxas),
    data: {
      origem: r.origem === 'ia' ? 'ia' : 'modelo',
      plano: {
        objetivo: str(p.objetivo),
        publicos: objects(p.publicos).map((x) => ({ nome: str(x.nome), descricao: str(x.descricao) })),
        anuncios: objects(p.anuncios).map((x) => ({ titulo: str(x.titulo), texto: str(x.texto), chamada: str(x.chamada), arte: str(x.arte) })),
        divisao: objects(p.divisao).map((x) => ({ item: str(x.item), percentual: num(x.percentual), motivo: str(x.motivo) })),
        acompanhar: strings(p.acompanhar),
        passos: strings(p.passos),
        avisos: strings(p.avisos)
      }
    }
  };
}

const titleOf = (brief: TrafficBrief) => clip(brief.anunciar, TITLE_MAX);
const listItemOf = ({ id, titulo, createdAt }: TrafficView): TrafficListItem => ({ id, titulo, createdAt });
const stored = ({ data, taxas }: NewTraffic) => ({ plano: data.plano, origem: data.origem, taxas });

export function prismaTrafficRepo(): TrafficRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).savedTrafficPlan.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map((r) => listItemOf(viewOf(r)));
    },
    async find(workspaceId, id) {
      const row = await (await db()).savedTrafficPlan.findFirst({ where: { id, workspaceId } });
      return row ? viewOf(row) : null;
    },
    async create(workspaceId, data) {
      const row = await (await db()).savedTrafficPlan.create({
        data: { workspaceId, titulo: titleOf(data.brief), briefing: data.brief as unknown as object, resultado: stored(data) as unknown as object }
      });
      return viewOf(row);
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).savedTrafficPlan.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

export function memoryTrafficRepo(): TrafficRepo {
  const items = new Map<string, { workspaceId: string; view: TrafficView }>();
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
      const id = `tra_${++seq}`;
      const view = viewOf({ id, titulo: titleOf(data.brief), briefing: data.brief, resultado: stored(data), createdAt: new Date(0) });
      items.set(id, { workspaceId: ws, view });
      return view;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    }
  };
}
