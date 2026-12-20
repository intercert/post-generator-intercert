// Repositório dos roteiros: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Toda consulta e
// gravação leva `workspaceId` (INV-3).
import { isVideoStyle } from '@/lib/video/styles';
import { clip } from '@/lib/strategy/text';
import { VIDEO_DURATIONS, VIDEO_FORMATS, VIDEO_RATIOS, type VideoBrief, type VideoListItem, type VideoScript, type VideoView } from '@/lib/video/types';

export interface NewVideoScript {
  briefing: VideoBrief;
  script: VideoScript;
  origem: VideoView['origem'];
}

export interface VideoRepo {
  list(workspaceId: string): Promise<VideoListItem[]>;
  find(workspaceId: string, id: string): Promise<VideoView | null>;
  create(workspaceId: string, data: NewVideoScript): Promise<VideoView>;
  /** Devolve falso se o roteiro não existe nesta empresa. */
  remove(workspaceId: string, id: string): Promise<boolean>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);
const pick = <T>(list: readonly T[], v: unknown): T | undefined => list.find((x) => x === v);

/** Lê o JSON gravado sem confiar nele: campo ruim vira vazio. */
export function readScript(value: unknown): VideoScript {
  const r = isObj(value) ? value : {};
  return {
    titulo: str(r.titulo),
    entendimento: str(r.entendimento),
    formato: pick(VIDEO_FORMATS, r.formato) ?? 'motion',
    duracao: pick(VIDEO_DURATIONS, r.duracao) ?? 30,
    proporcao: pick(VIDEO_RATIOS, r.proporcao) ?? '9:16',
    ...(isVideoStyle(r.estilo) ? { estilo: r.estilo, estiloPorque: str(r.estiloPorque) } : {}),
    gancho: str(r.gancho),
    cenas: objects(r.cenas).map((c) => ({
      inicio: num(c.inicio),
      fim: num(c.fim),
      visual: str(c.visual),
      animacao: str(c.animacao),
      textoTela: str(c.textoTela),
      narracao: str(c.narracao),
      som: str(c.som),
      ...(str(c.prompt) ? { prompt: str(c.prompt) } : {})
    })),
    trilha: str(r.trilha),
    chamadaFinal: str(r.chamadaFinal),
    legenda: str(r.legenda),
    hashtags: strings(r.hashtags),
    dicas: strings(r.dicas),
    promptMotion: str(r.promptMotion),
    avisos: strings(r.avisos)
  };
}

export function readVideoBrief(value: unknown): VideoBrief {
  const r = isObj(value) ? value : {};
  const formato = pick(VIDEO_FORMATS, r.formato);
  const duracao = pick(VIDEO_DURATIONS, r.duracao);
  const proporcao = pick(VIDEO_RATIOS, r.proporcao);
  return { pedido: str(r.pedido), ...(isVideoStyle(r.estilo) ? { estilo: r.estilo } : {}), ...(formato ? { formato } : {}), ...(duracao ? { duracao } : {}), ...(proporcao ? { proporcao } : {}) };
}

interface Row {
  id: string;
  titulo: string;
  briefing: unknown;
  roteiro: unknown;
  origem: string;
  createdAt: Date;
}

export function viewOf(row: Row): VideoView {
  return { ...readScript(row.roteiro), titulo: row.titulo, id: row.id, briefing: readVideoBrief(row.briefing), origem: row.origem === 'ia' ? 'ia' : 'modelo', createdAt: row.createdAt.toISOString() };
}

const listItemOf = (v: VideoView): VideoListItem => ({ id: v.id, titulo: v.titulo, duracao: v.duracao, formato: v.formato, createdAt: v.createdAt });

/** O repositório de verdade. O banco só é importado quando um método é chamado. */
export function prismaVideoRepo(): VideoRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).videoScript.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map((r) => listItemOf(viewOf(r)));
    },
    async find(workspaceId, id) {
      const row = await (await db()).videoScript.findFirst({ where: { id, workspaceId } });
      return row ? viewOf(row) : null;
    },
    async create(workspaceId, data) {
      const row = await (await db()).videoScript.create({
        data: {
          workspaceId,
          titulo: clip(data.script.titulo, 200),
          briefing: data.briefing as unknown as object,
          roteiro: data.script as unknown as object,
          origem: data.origem
        }
      });
      return viewOf(row);
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).videoScript.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

/** Em memória, com a mesma regra por empresa. */
export function memoryVideoRepo(): VideoRepo {
  const items = new Map<string, { workspaceId: string; view: VideoView }>();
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
      const id = `rot_${++seq}`;
      const view: VideoView = { ...data.script, id, briefing: data.briefing, origem: data.origem, createdAt: new Date(0).toISOString() };
      items.set(id, { workspaceId: ws, view });
      return view;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    }
  };
}
