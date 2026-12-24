// O repositório do funil: a interface que as três frentes usam, a versão sobre o Prisma (servidor) e a de memória (testes).
// Toda consulta e toda gravação levam `workspaceId` (INV-3): uma linha de outra empresa nunca é lida nem mudada.
// Sem regra de negócio aqui: gerar, validar e enviar ficam nos módulos de cada frente.
import {
  FUNNEL_STATES,
  isFunnelStage,
  isPieceKind,
  type FunnelBrief,
  type FunnelListItem,
  type FunnelPieceEdit,
  type FunnelPieceInput,
  type FunnelPieceView,
  type FunnelStageInfo,
  type FunnelState,
  type FunnelView,
  isInstagramPiece
} from '@/lib/agents/funnel-types';

/** O que se grava ao criar um funil (sempre `rascunho`). */
export interface NewFunnel {
  titulo: string;
  briefing: FunnelBrief;
  resumo: string;
  etapas: FunnelStageInfo[];
  pecas: FunnelPieceInput[];
  taskId?: string | null;
}

export interface FunnelRepo {
  list(workspaceId: string): Promise<FunnelListItem[]>;
  find(workspaceId: string, id: string): Promise<FunnelView | null>;
  create(workspaceId: string, data: NewFunnel): Promise<FunnelView>;
  /** Muda título, estado ou a tarefa ligada; devolve o funil novo, ou nulo se ele não existe nesta empresa. */
  updateMeta(workspaceId: string, id: string, patch: { titulo?: string; estado?: FunnelState; taskId?: string | null }): Promise<FunnelView | null>;
  /** Edita peças do funil (só campos presentes; peça de outro funil é ignorada); devolve o funil novo ou nulo. */
  editPieces(workspaceId: string, id: string, edits: readonly FunnelPieceEdit[]): Promise<FunnelView | null>;
  /** Marca as peças como enviadas ao pedido; devolve quantas mudaram (só as que ainda não tinham pedido). */
  markSent(workspaceId: string, funnelId: string, pieceIds: readonly string[], requestId: string): Promise<number>;
  /** Define (ou limpa, com nulo) o dia de início do funil; devolve o funil novo ou nulo. */
  setStart(workspaceId: string, id: string, inicio: string | null): Promise<FunnelView | null>;
  /** Liga uma peça ao post do calendário (dia e posição), ou desliga com nulos; devolve a peça ou nulo se ela não é desta empresa/funil. */
  linkPost(workspaceId: string, funnelId: string, pieceId: string, post: { date: string; slot: number } | null): Promise<FunnelPieceView | null>;
  /** Grava o texto de uma peça de apoio; devolve a peça ou nulo. */
  setPieceTexto(workspaceId: string, funnelId: string, pieceId: string, texto: string): Promise<FunnelPieceView | null>;
}

// ---------------------------------------------------------------- leitura segura do que está no banco

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Lê o JSON das etapas sem confiar nele: etapa desconhecida é ignorada, campo ruim vira vazio. */
export function readStages(value: unknown): FunnelStageInfo[] {
  if (!Array.isArray(value)) return [];
  const out: FunnelStageInfo[] = [];
  for (const raw of value) {
    if (!isObj(raw) || !isFunnelStage(raw.etapa)) continue;
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d);
    out.push({ etapa: raw.etapa, objetivo: text(raw.objetivo), mensagem: text(raw.mensagem), metrica: text(raw.metrica), diaInicio: num(raw.diaInicio, 1), diaFim: num(raw.diaFim, 1) });
  }
  return out;
}

/** Lê o briefing gravado; campo ausente ou inválido recebe o padrão (a linha antiga nunca derruba a tela). */
export function readBrief(value: unknown): FunnelBrief {
  const r = isObj(value) ? value : {};
  const goals = ['leads', 'vendas', 'agendamentos', 'autoridade'] as const;
  const paces = ['leve', 'normal', 'intenso'] as const;
  const days = typeof r.duracaoDias === 'number' && Number.isFinite(r.duracaoDias) ? Math.min(60, Math.max(7, Math.round(r.duracaoDias))) : 30;
  return {
    objetivo: text(r.objetivo),
    tipo: (goals as readonly unknown[]).includes(r.tipo) ? (r.tipo as FunnelBrief['tipo']) : 'leads',
    oferta: text(r.oferta),
    ...(text(r.publico) ? { publico: text(r.publico) } : {}),
    duracaoDias: days,
    ritmo: (paces as readonly unknown[]).includes(r.ritmo) ? (r.ritmo as FunnelBrief['ritmo']) : 'normal',
    ...(text(r.observacoes) ? { observacoes: text(r.observacoes) } : {})
  };
}

interface PieceRow {
  id: string;
  etapa: string;
  tipo: string;
  ordem: number;
  titulo: string;
  tema: string;
  cta: string;
  dia: number;
  texto: string | null;
  requestId: string | null;
  postDate: string | null;
  postSlot: number | null;
}

/** Linha do banco para a peça do app; nula se etapa ou tipo gravados não são conhecidos (a peça é ignorada). */
export function pieceOf(row: PieceRow): FunnelPieceView | null {
  if (!isFunnelStage(row.etapa) || !isPieceKind(row.tipo)) return null;
  return { id: row.id, etapa: row.etapa, tipo: row.tipo, ordem: row.ordem, titulo: row.titulo, tema: row.tema, cta: row.cta, dia: row.dia, texto: row.texto, requestId: row.requestId, postDate: row.postDate, postSlot: row.postSlot };
}

interface FunnelRow {
  id: string;
  titulo: string;
  briefing: unknown;
  resumo: string;
  etapas: unknown;
  estado: string;
  taskId: string | null;
  inicio: string | null;
  createdAt: Date;
  pieces: PieceRow[];
}

export function funnelOf(row: FunnelRow): FunnelView {
  const estado: FunnelState = (FUNNEL_STATES as readonly string[]).includes(row.estado) ? (row.estado as FunnelState) : 'rascunho';
  const pecas = row.pieces.map(pieceOf).filter((p): p is FunnelPieceView => p !== null).sort((a, b) => a.ordem - b.ordem);
  return { id: row.id, titulo: row.titulo, estado, briefing: readBrief(row.briefing), resumo: row.resumo, etapas: readStages(row.etapas), pecas, taskId: row.taskId, inicio: row.inicio, createdAt: row.createdAt.toISOString() };
}

export function listItemOf(view: FunnelView): FunnelListItem {
  return { id: view.id, titulo: view.titulo, estado: view.estado, totalPecas: view.pecas.length, enviadas: view.pecas.filter((p) => isInstagramPiece(p.tipo) && p.requestId).length, createdAt: view.createdAt };
}

// ---------------------------------------------------------------- Prisma (servidor)

/** O repositório de verdade. Importa o banco só quando é chamado, para os testes não o carregarem. */
export async function prismaFunnelRepo(): Promise<FunnelRepo> {
  const { getPrisma } = await import('@/lib/prisma');
  const prisma = getPrisma();
  const include = { pieces: { orderBy: { ordem: 'asc' as const } } };
  const load = async (workspaceId: string, id: string) => {
    const row = await prisma.funnel.findFirst({ where: { id, workspaceId }, include });
    return row ? funnelOf(row) : null;
  };
  return {
    async list(workspaceId) {
      const rows = await prisma.funnel.findMany({ where: { workspaceId }, include, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map((r) => listItemOf(funnelOf(r)));
    },
    find: load,
    async create(workspaceId, data) {
      const row = await prisma.funnel.create({
        data: {
          workspaceId,
          titulo: data.titulo,
          briefing: data.briefing as unknown as object,
          resumo: data.resumo,
          etapas: data.etapas as unknown as object[],
          taskId: data.taskId ?? null,
          pieces: { create: data.pecas.map((p, i) => ({ workspaceId, etapa: p.etapa, tipo: p.tipo, ordem: i, titulo: p.titulo, tema: p.tema, cta: p.cta, dia: p.dia })) }
        },
        include
      });
      return funnelOf(row);
    },
    async updateMeta(workspaceId, id, patch) {
      const { count } = await prisma.funnel.updateMany({ where: { id, workspaceId }, data: patch });
      return count === 0 ? null : load(workspaceId, id);
    },
    async editPieces(workspaceId, id, edits) {
      const exists = await prisma.funnel.findFirst({ where: { id, workspaceId }, select: { id: true } });
      if (!exists) return null;
      for (const e of edits) {
        const data = { ...(e.titulo !== undefined ? { titulo: e.titulo } : {}), ...(e.tema !== undefined ? { tema: e.tema } : {}), ...(e.cta !== undefined ? { cta: e.cta } : {}), ...(e.dia !== undefined ? { dia: e.dia } : {}) };
        if (Object.keys(data).length > 0) await prisma.funnelPiece.updateMany({ where: { id: e.id, funnelId: id, workspaceId }, data });
      }
      return load(workspaceId, id);
    },
    async setStart(workspaceId, id, inicio) {
      const { count } = await prisma.funnel.updateMany({ where: { id, workspaceId }, data: { inicio } });
      return count === 0 ? null : load(workspaceId, id);
    },
    async linkPost(workspaceId, funnelId, pieceId, post) {
      const { count } = await prisma.funnelPiece.updateMany({ where: { id: pieceId, funnelId, workspaceId }, data: { postDate: post?.date ?? null, postSlot: post?.slot ?? null } });
      if (count === 0) return null;
      const row = await prisma.funnelPiece.findFirst({ where: { id: pieceId, workspaceId } });
      return row ? pieceOf(row) : null;
    },
    async markSent(workspaceId, funnelId, pieceIds, requestId) {
      if (pieceIds.length === 0) return 0;
      const { count } = await prisma.funnelPiece.updateMany({ where: { id: { in: [...pieceIds] }, funnelId, workspaceId, requestId: null }, data: { requestId } });
      return count;
    },
    async setPieceTexto(workspaceId, funnelId, pieceId, texto) {
      const { count } = await prisma.funnelPiece.updateMany({ where: { id: pieceId, funnelId, workspaceId }, data: { texto } });
      if (count === 0) return null;
      const row = await prisma.funnelPiece.findFirst({ where: { id: pieceId, workspaceId } });
      return row ? pieceOf(row) : null;
    }
  };
}

// ---------------------------------------------------------------- memória (testes)

/** Repositório em memória com a mesma regra por empresa; não precisa de banco. */
export function memoryFunnelRepo(): FunnelRepo & { dump(): FunnelView[] } {
  const funnels = new Map<string, { workspaceId: string; view: FunnelView }>();
  let seq = 0;
  const get = (ws: string, id: string) => {
    const f = funnels.get(id);
    return f && f.workspaceId === ws ? f : null;
  };
  return {
    dump: () => [...funnels.values()].map((f) => f.view),
    async list(ws) {
      return [...funnels.values()].filter((f) => f.workspaceId === ws).map((f) => listItemOf(f.view)).reverse();
    },
    async find(ws, id) {
      return get(ws, id)?.view ?? null;
    },
    async create(ws, data) {
      const id = `fun_${++seq}`;
      const view: FunnelView = {
        id,
        titulo: data.titulo,
        estado: 'rascunho',
        briefing: data.briefing,
        resumo: data.resumo,
        etapas: data.etapas,
        pecas: data.pecas.map((p, i) => ({ ...p, id: `${id}_p${i}`, ordem: i, texto: null, requestId: null, postDate: null, postSlot: null })),
        taskId: data.taskId ?? null,
        inicio: null,
        createdAt: new Date(0).toISOString()
      };
      funnels.set(id, { workspaceId: ws, view });
      return view;
    },
    async updateMeta(ws, id, patch) {
      const f = get(ws, id);
      if (!f) return null;
      f.view = { ...f.view, ...(patch.titulo !== undefined ? { titulo: patch.titulo } : {}), ...(patch.estado !== undefined ? { estado: patch.estado } : {}), ...(patch.taskId !== undefined ? { taskId: patch.taskId } : {}) };
      return f.view;
    },
    async editPieces(ws, id, edits) {
      const f = get(ws, id);
      if (!f) return null;
      f.view = { ...f.view, pecas: f.view.pecas.map((p) => ({ ...p, ...(edits.find((e) => e.id === p.id) ? Object.fromEntries(Object.entries(edits.find((e) => e.id === p.id)!).filter(([k, v]) => k !== 'id' && v !== undefined)) : {}) })) };
      return f.view;
    },
    async setStart(ws, id, inicio) {
      const f = get(ws, id);
      if (!f) return null;
      f.view = { ...f.view, inicio };
      return f.view;
    },
    async linkPost(ws, funnelId, pieceId, post) {
      const f = get(ws, funnelId);
      const piece = f?.view.pecas.find((p) => p.id === pieceId);
      if (!f || !piece) return null;
      const next = { ...piece, postDate: post?.date ?? null, postSlot: post?.slot ?? null };
      f.view = { ...f.view, pecas: f.view.pecas.map((p) => (p.id === pieceId ? next : p)) };
      return next;
    },
    async markSent(ws, funnelId, pieceIds, requestId) {
      const f = get(ws, funnelId);
      if (!f) return 0;
      let n = 0;
      f.view = { ...f.view, pecas: f.view.pecas.map((p) => (pieceIds.includes(p.id) && !p.requestId ? (n++, { ...p, requestId }) : p)) };
      return n;
    },
    async setPieceTexto(ws, funnelId, pieceId, texto) {
      const f = get(ws, funnelId);
      const piece = f?.view.pecas.find((p) => p.id === pieceId);
      if (!f || !piece) return null;
      const next = { ...piece, texto };
      f.view = { ...f.view, pecas: f.view.pecas.map((p) => (p.id === pieceId ? next : p)) };
      return next;
    }
  };
}
