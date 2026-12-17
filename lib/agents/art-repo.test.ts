// O repositório da arte com um Prisma simulado em memória: sem banco. Confere que toda consulta filtra por empresa e que o
// post e o item do calendário são gravados juntos, sem passar por cima de um dia ocupado.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@/generated/prisma/client';

type Row = Record<string, unknown> & { id: string; workspaceId: string };

const h = vi.hoisted(() => ({
  db: { agentTask: [] as unknown[], agentRequest: [] as unknown[], brand: [] as unknown[], post: [] as unknown[], calendarEntry: [] as unknown[] } as Record<string, Row[]>,
  seq: 0,
  /** Faz a próxima criação de `post` falhar como a restrição única do banco. */
  uniqueOnPost: false,
  /** Cria uma tarefa `arte` concorrente logo depois da criação (corrida entre duas execuções). */
  raceWith: null as null | Row
}));

const matches = (row: Row, where: Record<string, unknown>): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Array<Record<string, unknown>>).some((w) => matches(row, w));
    if (v && typeof v === 'object' && ('lt' in v || 'gte' in v || 'lte' in v)) {
      const r = v as { lt?: Date | string; gte?: string; lte?: string };
      const x = row[k] as Date | string;
      return (r.lt === undefined || x < r.lt) && (r.gte === undefined || x >= r.gte) && (r.lte === undefined || x <= r.lte);
    }
    return row[k] === v;
  });

const model = (name: string) => ({
  findFirst: async ({ where }: { where: Record<string, unknown> }) => h.db[name].find((r) => matches(r, where)) ?? null,
  // O repositório pede do mais antigo para o mais novo (createdAt, depois id)
  findMany: async ({ where }: { where: Record<string, unknown> }) =>
    h.db[name]
      .filter((r) => matches(r, where))
      .sort((a, b) => ((a.createdAt as Date)?.getTime?.() ?? 0) - ((b.createdAt as Date)?.getTime?.() ?? 0) || a.id.localeCompare(b.id)),
  findUnique: async ({ where }: { where: Record<string, unknown> }) => {
    const key = (where.workspaceId_date_slot ?? where) as Record<string, unknown>;
    return h.db[name].find((r) => matches(r, key)) ?? null;
  },
  create: async ({ data }: { data: Record<string, unknown> }) => {
    if (name === 'post' && h.uniqueOnPost) throw new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: 'teste' });
    const row = { createdAt: new Date('2026-12-17T12:00:00Z'), updatedAt: new Date('2026-12-17T12:00:00Z'), decididaEm: null, output: null, nota: null, ...data, id: `${name}-${++h.seq}` } as unknown as Row;
    h.db[name].push(row);
    if (name === 'agentTask' && h.raceWith) {
      // Outra execução criou a sua um instante ANTES: a mais antiga é a que vale
      h.db.agentTask.push({ ...h.raceWith, createdAt: new Date('2026-12-17T11:59:59Z') });
      h.raceWith = null;
    }
    return row;
  },
  updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
    const rows = h.db[name].filter((r) => matches(r, where));
    for (const r of rows) Object.assign(r, data, data.output === Prisma.DbNull ? { output: null } : {});
    return { count: rows.length };
  },
  deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
    const before = h.db[name].length;
    h.db[name] = h.db[name].filter((r) => !matches(r, where));
    return { count: before - h.db[name].length };
  }
});

const prisma = {
  agentTask: model('agentTask'),
  agentRequest: model('agentRequest'),
  brand: model('brand'),
  post: model('post'),
  calendarEntry: model('calendarEntry'),
  $transaction: async <T>(run: (tx: unknown) => Promise<T>) => run(prisma)
};
vi.mock('@/lib/prisma', () => ({ getPrisma: () => prisma }));

import { prismaArtRepo } from '@/lib/agents/art-repo';
import type { PostToSave } from '@/lib/agents/art-director';
import type { TaskRow } from '@/lib/agents/executor';

const POST: PostToSave = {
  date: '2026-12-18',
  slot: 1,
  titulo: 'Título',
  layout: 'cartao',
  formatId: 'instagram-feed-quadrado',
  legenda: 'Legenda',
  usedProvider: 'claude',
  imageProvider: 'Gemini',
  imageWarning: '',
  imagePrompt: 'p',
  imageJson: '{}',
  postPrompt: 'pp',
  postJson: '{}',
  brandJson: '{}',
  imageType: 'image/png',
  image: new Uint8Array([1, 2, 3]),
  entry: { objetivo: 'Objetivo', detalhes: 'Detalhes' }
};

const task = (over: Partial<Row>): Row => ({ id: 't', workspaceId: 'ws-1', requestId: 'r1', agent: 'redator', kind: 'post', titulo: 'x', input: {}, output: null, estado: 'aprovada', nota: null, createdAt: new Date('2026-12-17T11:00:00Z'), updatedAt: new Date('2026-12-17T11:00:00Z'), decididaEm: null, ...over });

beforeEach(() => {
  for (const k of Object.keys(h.db)) h.db[k] = [];
  h.seq = 0;
  h.uniqueOnPost = false;
  h.raceWith = null;
});

describe('prismaArtRepo', () => {
  it('só enxerga tarefas da própria empresa', async () => {
    h.db.agentTask.push(task({ id: 'minha' }), task({ id: 'alheia', workspaceId: 'ws-2' }));
    const repo = prismaArtRepo();
    expect((await repo.findTask('ws-1', 'minha'))?.id).toBe('minha');
    expect(await repo.findTask('ws-1', 'alheia')).toBeNull();
  });

  it('cria a tarefa arte em andamento, ligada ao post', async () => {
    h.db.agentTask.push(task({ id: 'post-1' }));
    const repo = prismaArtRepo();
    const id = await repo.claimArt('ws-1', { postTaskId: 'post-1', requestId: 'r1', titulo: 'Arte: x', existing: null, staleBefore: new Date() });
    expect(id).toBeTruthy();
    expect(h.db.agentTask.find((t) => t.id === id)).toMatchObject({ agent: 'diretor-de-arte', kind: 'arte', estado: 'em_andamento', input: { postTaskId: 'post-1' }, workspaceId: 'ws-1' });
    expect((await repo.findArtTask('ws-1', 'post-1'))?.id).toBe(id);
    expect(await repo.findArtTask('ws-2', 'post-1')).toBeNull();
  });

  it('retoma a que falhou, mas não a que está em andamento agora', async () => {
    h.db.agentTask.push(task({ id: 'post-1' }), task({ id: 'arte-1', agent: 'diretor-de-arte', kind: 'arte', input: { postTaskId: 'post-1' }, estado: 'falhou', nota: 'x' }));
    const repo = prismaArtRepo();
    const existing = (await repo.findArtTask('ws-1', 'post-1')) as TaskRow;
    expect(await repo.claimArt('ws-1', { postTaskId: 'post-1', requestId: 'r1', titulo: 'Arte: y', existing, staleBefore: new Date('2026-12-17T11:00:00Z') })).toBe('arte-1');
    expect(h.db.agentTask.find((t) => t.id === 'arte-1')).toMatchObject({ estado: 'em_andamento', nota: null, titulo: 'Arte: y' });
    // Já em andamento (atualizada depois do corte): outra execução não pega
    expect(await repo.claimArt('ws-1', { postTaskId: 'post-1', requestId: 'r1', titulo: 'Arte: y', existing, staleBefore: new Date('2026-12-17T10:00:00Z') })).toBeNull();
  });

  it('se duas execuções criaram a tarefa ao mesmo tempo, só a mais antiga segue', async () => {
    h.db.agentTask.push(task({ id: 'post-1' }));
    h.raceWith = task({ id: 'arte-concorrente', agent: 'diretor-de-arte', kind: 'arte', input: { postTaskId: 'post-1' }, estado: 'em_andamento' });
    const repo = prismaArtRepo();
    const id = await repo.claimArt('ws-1', { postTaskId: 'post-1', requestId: 'r1', titulo: 'Arte: x', existing: null, staleBefore: new Date() });
    expect(id).toBeNull();
    expect(h.db.agentTask.filter((t) => t.kind === 'arte').map((t) => t.id)).toEqual(['arte-concorrente']);
  });

  it('grava o post (com a imagem) e o item do calendário como gerado, juntos', async () => {
    const repo = prismaArtRepo();
    const { postId } = await repo.savePost('ws-1', POST);
    expect(h.db.post).toHaveLength(1);
    expect(h.db.post[0]).toMatchObject({ id: postId, workspaceId: 'ws-1', date: '2026-12-18', slot: 1, imageType: 'image/png' });
    expect(h.db.post[0].image).toEqual(new Uint8Array([1, 2, 3]));
    expect(h.db.post[0]).not.toHaveProperty('entry');
    expect(h.db.calendarEntry[0]).toMatchObject({ workspaceId: 'ws-1', date: '2026-12-18', slot: 1, status: 'gerado', objetivo: 'Objetivo' });
  });

  it('recusa (409) um dia e posição que já têm post ou item do calendário, sem gravar nada', async () => {
    h.db.calendarEntry.push({ id: 'c1', workspaceId: 'ws-1', date: '2026-12-18', slot: 1 });
    const repo = prismaArtRepo();
    await expect(repo.savePost('ws-1', POST)).rejects.toMatchObject({ status: 409 });
    expect(h.db.post).toHaveLength(0);
    // Em outra empresa o mesmo dia está livre
    await expect(repo.savePost('ws-2', POST)).resolves.toBeTruthy();
  });

  it('a restrição única do banco também vira 409', async () => {
    h.uniqueOnPost = true;
    await expect(prismaArtRepo().savePost('ws-1', POST)).rejects.toMatchObject({ status: 409 });
  });

  it('lista as posições ocupadas por posts e por itens do calendário, só da empresa e dentro da janela', async () => {
    h.db.post.push({ id: 'p', workspaceId: 'ws-1', date: '2026-12-18', slot: 1 }, { id: 'p2', workspaceId: 'ws-2', date: '2026-12-19', slot: 1 });
    h.db.calendarEntry.push({ id: 'c', workspaceId: 'ws-1', date: '2026-12-20', slot: 2 }, { id: 'c2', workspaceId: 'ws-1', date: '2027-06-01', slot: 1 });
    expect((await prismaArtRepo().takenKeys('ws-1', '2026-12-17', '2027-01-01')).sort()).toEqual(['2026-12-18:1', '2026-12-20:2']);
  });

  it('terminar a arte só mexe numa tarefa em andamento da própria empresa', async () => {
    h.db.agentTask.push(task({ id: 'a', agent: 'diretor-de-arte', kind: 'arte', estado: 'em_andamento' }), task({ id: 'b', workspaceId: 'ws-2', agent: 'diretor-de-arte', kind: 'arte', estado: 'em_andamento' }));
    const repo = prismaArtRepo();
    await repo.finishArt('ws-1', 'b', { estado: 'falhou', nota: 'x' });
    expect(h.db.agentTask.find((t) => t.id === 'b')?.estado).toBe('em_andamento');
    await repo.finishArt('ws-1', 'a', { estado: 'aguardando_aprovacao', output: { postId: 'p' }, nota: null });
    expect(h.db.agentTask.find((t) => t.id === 'a')).toMatchObject({ estado: 'aguardando_aprovacao', output: { postId: 'p' } });
    await repo.finishArt('ws-1', 'a', { estado: 'falhou', nota: 'depois' });
    expect(h.db.agentTask.find((t) => t.id === 'a')?.estado).toBe('aguardando_aprovacao');
  });
});
