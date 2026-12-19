// Repositório das estratégias: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Toda consulta e
// gravação leva `workspaceId` (INV-3).
import { BRIEF_FIELDS } from '@/lib/strategy/brief';
import { clip, TITLE_MAX } from '@/lib/strategy/text';
import { LAYER_KINDS, type StrategyBrief, type StrategyLayer, type StrategyListItem, type StrategyPlan, type StrategyView } from '@/lib/strategy/types';

export interface NewStrategy {
  briefing: StrategyBrief;
  plan: StrategyPlan;
  origem: StrategyView['origem'];
}

export interface StrategyRepo {
  list(workspaceId: string): Promise<StrategyListItem[]>;
  find(workspaceId: string, id: string): Promise<StrategyView | null>;
  create(workspaceId: string, data: NewStrategy): Promise<StrategyView>;
  /** Devolve falso se a estratégia não existe nesta empresa. */
  remove(workspaceId: string, id: string): Promise<boolean>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);

function readLayer(r: Record<string, unknown>): StrategyLayer | null {
  if (!(LAYER_KINDS as readonly unknown[]).includes(r.tipo)) return null;
  const a = isObj(r.anuncio) ? r.anuncio : null;
  return {
    tipo: r.tipo as StrategyLayer['tipo'],
    nome: str(r.nome),
    publico: str(r.publico),
    canal: str(r.canal),
    acao: str(r.acao),
    entregas: strings(r.entregas),
    avanca: str(r.avanca),
    metrica: str(r.metrica),
    ...(a ? { anuncio: { conteudo: str(a.conteudo), legenda: str(a.legenda), publico: str(a.publico), verba: str(a.verba) } } : {}),
    mensagens: objects(r.mensagens).map((m) => ({ titulo: str(m.titulo), texto: str(m.texto) })),
    objecoes: objects(r.objecoes).map((o) => ({ objecao: str(o.objecao), resposta: str(o.resposta) })),
    formulario: strings(r.formulario)
  };
}

/** Lê o JSON gravado sem confiar nele: campo ruim vira vazio e camada desconhecida é ignorada. */
export function readPlan(value: unknown): StrategyPlan {
  const r = isObj(value) ? value : {};
  return {
    titulo: str(r.titulo),
    resumo: str(r.resumo),
    prioridade: str(r.prioridade),
    metricaChave: str(r.metricaChave),
    camadas: objects(r.camadas).map(readLayer).filter((l): l is StrategyLayer => l !== null),
    avisos: strings(r.avisos)
  };
}

export function readBrief(value: unknown): StrategyBrief {
  const r = isObj(value) ? value : {};
  const brief: StrategyBrief = { intencao: str(r.intencao) };
  for (const key of BRIEF_FIELDS) {
    if (str(r[key])) brief[key] = str(r[key]);
  }
  return brief;
}

interface Row {
  id: string;
  titulo: string;
  briefing: unknown;
  plano: unknown;
  origem: string;
  createdAt: Date;
}

export function viewOf(row: Row): StrategyView {
  return { ...readPlan(row.plano), titulo: row.titulo, id: row.id, briefing: readBrief(row.briefing), origem: row.origem === 'ia' ? 'ia' : 'modelo', createdAt: row.createdAt.toISOString() };
}

const listItemOf = (v: StrategyView): StrategyListItem => ({ id: v.id, titulo: v.titulo, camadas: v.camadas.length, createdAt: v.createdAt });

/** O repositório de verdade. O banco só é importado quando um método é chamado. */
export function prismaStrategyRepo(): StrategyRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).salesStrategy.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map((r) => listItemOf(viewOf(r)));
    },
    async find(workspaceId, id) {
      const row = await (await db()).salesStrategy.findFirst({ where: { id, workspaceId } });
      return row ? viewOf(row) : null;
    },
    async create(workspaceId, data) {
      const row = await (await db()).salesStrategy.create({
        data: {
          workspaceId,
          titulo: clip(data.plan.titulo, TITLE_MAX),
          briefing: data.briefing as unknown as object,
          plano: data.plan as unknown as object,
          origem: data.origem
        }
      });
      return viewOf(row);
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).salesStrategy.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

/** Em memória, com a mesma regra por empresa. */
export function memoryStrategyRepo(): StrategyRepo {
  const items = new Map<string, { workspaceId: string; view: StrategyView }>();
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
      const id = `est_${++seq}`;
      const view: StrategyView = { ...data.plan, id, briefing: data.briefing, origem: data.origem, createdAt: new Date(0).toISOString() };
      items.set(id, { workspaceId: ws, view });
      return view;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    }
  };
}
