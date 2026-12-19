// Repositório da arte em memória, só para os testes (sem banco). Imita as regras do repositório do Prisma: tudo por empresa,
// `claimArt` atômico e `savePost` que recusa dia e posição ocupados.
import { ApiError } from '@/lib/api-error';
import { DEFAULT_BRAND, type Brand } from '@/lib/brand';
import { ART_AGENT, type ArtRepo, type PostToSave, type SlideToSave } from '@/lib/agents/art-director';
import { readArtInput } from '@/lib/agents/art-types';
import type { RequestRow, TaskRow } from '@/lib/agents/executor';
import type { PostDraft } from '@/lib/agents/order-types';

export interface MemoryArtRepo extends ArtRepo {
  tasks: TaskRow[];
  requests: RequestRow[];
  brand: Brand | null;
  /** Posts salvos, com a chave `AAAA-MM-DD:N`. */
  posts: Array<PostToSave & { id: string; workspaceId: string }>;
  /** Chaves ocupadas por itens do calendário que não são de um post salvo aqui. */
  planned: string[];
  clock: { now: Date };
  slides: Array<SlideToSave & { workspaceId: string }>;
}

export const WS = 'ws-1';

export const DRAFT: PostDraft = {
  tema: 'Certificado digital A1 para contadores',
  formato: 'feed',
  formatoId: 'instagram-feed-quadrado',
  layout: 'cartao',
  eyebrow: 'Dica rápida',
  titulo: 'Seu certificado digital **sempre em dia**',
  subtitulo: 'Renove antes de vencer',
  itens: ['Renovação online', 'Suporte rápido'],
  cta: 'Fale com a InterCert',
  legenda: 'Renove o certificado digital sem correria. #certificadodigital #intercert',
  hashtags: ['#certificadodigital', '#intercert'],
  provider: 'claude',
  model: 'modelo-teste'
};

export function memoryArtRepo(): MemoryArtRepo {
  let seq = 0;
  const repo: MemoryArtRepo = {
    tasks: [],
    requests: [],
    brand: { ...DEFAULT_BRAND, nome: 'InterCert' },
    posts: [],
    planned: [],
    clock: { now: new Date('2026-12-17T12:00:00Z') },
    slides: [],

    async readySlides(ws, taskId) {
      return repo.slides.filter((s) => s.workspaceId === ws && s.taskId === taskId).map((s) => s.ordem);
    },
    async saveSlide(ws, slide) {
      repo.slides = [...repo.slides.filter((s) => !(s.taskId === slide.taskId && s.ordem === slide.ordem)), { ...slide, workspaceId: ws }];
    },
    async findSlide(ws, taskId, ordem) {
      return repo.slides.find((s) => s.workspaceId === ws && s.taskId === taskId && s.ordem === ordem) ?? null;
    },
    async listArtTasks(ws, requestId) {
      return repo.tasks.filter((t) => t.workspaceId === ws && t.requestId === requestId && t.kind === 'arte').map((t) => ({ ...t }));
    },

    async findTask(ws, id) {
      const t = repo.tasks.find((x) => x.id === id && x.workspaceId === ws);
      return t ? { ...t } : null;
    },
    async findRequest(ws, id) {
      return repo.requests.find((r) => r.id === id && r.workspaceId === ws) ?? null;
    },
    async findArtTask(ws, postTaskId) {
      const t = repo.tasks.find((x) => x.workspaceId === ws && x.kind === 'arte' && readArtInput(x.input).postTaskId === postTaskId);
      return t ? { ...t } : null;
    },
    async loadBrand(ws) {
      return ws === WS ? repo.brand : null;
    },
    async takenKeys(ws, from, to) {
      const own = repo.posts.filter((p) => p.workspaceId === ws).map((p) => `${p.date}:${p.slot}`);
      return [...own, ...repo.planned].filter((k) => k.slice(0, 10) >= from && k.slice(0, 10) <= to);
    },
    async claimArt(ws, { postTaskId, requestId, titulo, existing, staleBefore }) {
      if (existing) {
        const t = repo.tasks.find((x) => x.id === existing.id && x.workspaceId === ws);
        if (!t) return null;
        const reclaimable = t.estado === 'falhou' || t.estado === 'pendente' || (t.estado === 'em_andamento' && t.updatedAt < staleBefore);
        if (!reclaimable) return null;
        Object.assign(t, { estado: 'em_andamento', nota: null, output: null, titulo, updatedAt: repo.clock.now });
        return t.id;
      }
      const task: TaskRow = {
        id: `arte-${++seq}`,
        workspaceId: ws,
        requestId,
        agent: ART_AGENT,
        kind: 'arte',
        titulo,
        input: { postTaskId },
        output: null,
        estado: 'em_andamento',
        nota: null,
        createdAt: repo.clock.now,
        updatedAt: repo.clock.now,
        decididaEm: null
      };
      repo.tasks.push(task);
      return task.id;
    },
    async savePost(ws, post) {
      const key = `${post.date}:${post.slot}`;
      if (repo.posts.some((p) => p.workspaceId === ws && `${p.date}:${p.slot}` === key) || repo.planned.includes(key)) throw new ApiError('Esse dia já tem um post nessa posição.', 409);
      const id = `post-${++seq}`;
      repo.posts.push({ ...post, id, workspaceId: ws });
      return { postId: id };
    },
    async finishArt(ws, id, patch) {
      const t = repo.tasks.find((x) => x.id === id && x.workspaceId === ws && x.estado === 'em_andamento');
      if (!t) return;
      Object.assign(t, { estado: patch.estado, nota: patch.nota ?? null, ...(patch.output === undefined ? {} : { output: patch.output }), updatedAt: repo.clock.now });
    }
  };
  return repo;
}

/** Uma tarefa `post` do Redator, já no estado pedido. */
export function postTask(overrides: Partial<TaskRow> = {}): TaskRow {
  const now = new Date('2026-12-17T11:00:00Z');
  return {
    id: 'post-task-1',
    workspaceId: WS,
    requestId: 'req-1',
    agent: 'redator',
    kind: 'post',
    titulo: 'Post: certificado digital',
    input: { ordem: 0 },
    output: DRAFT,
    estado: 'aprovada',
    nota: null,
    createdAt: now,
    updatedAt: now,
    decididaEm: now,
    ...overrides
  };
}

export function request(overrides: Partial<RequestRow> = {}): RequestRow {
  return { id: 'req-1', workspaceId: WS, titulo: 'Certificado digital', briefing: { objetivo: 'Lembrar a renovação do certificado' }, estado: 'em_andamento', createdAt: new Date('2026-12-17T10:00:00Z'), ...overrides };
}
