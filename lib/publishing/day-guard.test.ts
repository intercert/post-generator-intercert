// As regras entre post, calendário e agendamento, pelas rotas e pelo repositório de verdade sobre um Prisma falso em
// memória. Sem banco, sem rede.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;

const h = vi.hoisted(() => {
  const state = { publication: [] as Row[], post: [] as Row[], calendarEntry: [] as Row[] };
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, cond]) =>
      cond && typeof cond === 'object' && 'in' in cond ? (cond.in as unknown[]).includes(row[key]) : row[key] === cond
    );
  const table = (name: keyof typeof state) => ({
    findFirst: async ({ where }: { where: Row }) => state[name].find((r) => matches(r, where)) ?? null,
    findUniqueOrThrow: async ({ where }: { where: Row }) => state[name].find((r) => matches(r, where))!,
    create: async ({ data }: { data: Row }) => {
      const row = { id: `${name}${state[name].length + 1}`, ...data };
      state[name].push(row);
      return row;
    },
    update: async ({ where, data }: { where: Row; data: Row }) => Object.assign(state[name].find((r) => matches(r, where))!, data),
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const rows = state[name].filter((r) => matches(r, where));
      rows.forEach((r) => Object.assign(r, data));
      return { count: rows.length };
    },
    deleteMany: async ({ where }: { where: Row }) => {
      const before = state[name].length;
      state[name] = state[name].filter((r) => !matches(r, where));
      return { count: before - state[name].length };
    }
  });
  const prisma = {
    workspace: { upsert: async () => ({ id: 'w1' }) },
    publication: table('publication'),
    post: table('post'),
    calendarEntry: table('calendarEntry'),
    // Com função: desfaz tudo se ela falhar, como a transação de verdade
    $transaction: async (arg: unknown): Promise<unknown> => {
      if (Array.isArray(arg)) return Promise.all(arg);
      const snapshot = structuredClone(state);
      try {
        return await (arg as (tx: unknown) => Promise<unknown>)(prisma);
      } catch (error) {
        Object.assign(state, snapshot);
        throw error;
      }
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));

import { DELETE as deleteDay } from '@/app/api/calendar/[date]/route';
import { DELETE as deletePost, PATCH as patchPost, PUT as putPost } from '@/app/api/posts/[date]/route';
import { guardedStatus, SCHEDULED_MARK } from '@/lib/publishing/day-guard';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';

const DATE = '2026-12-22';
const KEY = { workspaceId: 'w1', date: DATE, slot: 1 };
const context = { params: Promise.resolve({ date: DATE }) };
const request = (method: string, body?: BodyInit) => new Request(`http://localhost/x/${DATE}?slot=1`, { method, body });

function seed(estado: string | null, status = 'agendado') {
  h.state.post = [{ ...KEY, legenda: 'antiga' }];
  h.state.calendarEntry = [{ ...KEY, status }];
  h.state.publication = estado ? [{ id: 'p1', ...KEY, estado, agendadaPara: new Date(), approvedAt: new Date() }] : [];
}
const estados = () => h.state.publication.map((p) => p.estado);
const status = () => h.state.calendarEntry[0]?.status;

const save = () => {
  const form = new FormData();
  form.set('formatId', 'instagram-feed-quadrado');
  form.set('image', new Blob([new Uint8Array([1])], { type: 'image/png' }), 'a.png');
  return putPost(request('PUT', form), context);
};
const caption = () => patchPost(request('PATCH', JSON.stringify({ legenda: 'nova' })), context);

beforeEach(() => seed('agendada'));

describe('apagar o post ou remover o dia', () => {
  it('apagar o post cancela o agendamento e o dia volta a "a fazer"', async () => {
    expect((await deletePost(request('DELETE'), context)).status).toBe(200);
    expect(estados()).toEqual(['aprovada']);
    expect(h.state.post).toHaveLength(0);
    expect(status()).toBe('pendente');
  });

  it('remover o dia cancela o agendamento', async () => {
    expect((await deleteDay(request('DELETE'), context)).status).toBe(200);
    expect(estados()).toEqual(['aprovada']);
    expect(h.state.post).toHaveLength(0);
    expect(h.state.calendarEntry).toHaveLength(0);
  });

  it('publicando: os dois recusam com 409 e nada muda', async () => {
    for (const run of [deletePost, deleteDay]) {
      seed('publicando');
      const res = await run(request('DELETE'), context);
      expect(res.status).toBe(409);
      expect((await res.json()).error).toContain('sendo publicado');
      expect(estados()).toEqual(['publicando']);
      expect(h.state.post).toHaveLength(1);
      expect(h.state.calendarEntry).toHaveLength(1);
    }
  });
});

describe('regravar o post', () => {
  it.each(['agendada', 'publicando'])('%s: salvar e editar a legenda recusam com 409', async (estado) => {
    seed(estado);
    for (const run of [save, caption]) expect((await run()).status).toBe(409);
    expect(h.state.post[0].legenda).toBe('antiga');
  });

  it('sem agendamento ativo a legenda é salva', async () => {
    seed('aprovada', 'gerado');
    expect((await caption()).status).toBe(200);
    expect(h.state.post[0].legenda).toBe('nova');
  });
});

describe('situação do dia no calendário', () => {
  const create = (agendadaPara?: Date) =>
    prismaPublicationRepo().create('w1', { date: DATE, slot: 1, igUserId: 'ig', legenda: 'l', story: false, jpeg: new Uint8Array([1]), approvedAt: new Date(), agendadaPara });

  it('agendar marca "agendado"; aprovar para publicar já não marca', async () => {
    seed(null, 'gerado');
    await create();
    expect(status()).toBe('gerado');
    await create(new Date());
    expect(status()).toBe('agendado');
  });

  it('agendar não rebaixa "postado"', async () => {
    seed(null, 'postado');
    await create(new Date());
    expect(status()).toBe('postado');
  });

  it('cancelar e falhar voltam para "gerado"', async () => {
    await prismaPublicationRepo().cancelScheduled('w1', 'p1');
    expect(status()).toBe('gerado');
    seed('publicando');
    await prismaPublicationRepo().markFailed('p1', 'erro');
    expect(status()).toBe('gerado');
  });

  it('falhar não rebaixa "postado", nem libera o dia que ainda tem outro agendamento', async () => {
    seed('publicando', 'postado');
    await prismaPublicationRepo().markFailed('p1', 'erro');
    expect(status()).toBe('postado');

    seed('publicando');
    h.state.publication.push({ id: 'p2', ...KEY, estado: 'agendada', approvedAt: new Date() });
    await prismaPublicationRepo().markFailed('p1', 'erro');
    expect(status()).toBe('agendado');
  });
});

describe('guardedStatus', () => {
  const db = (estado: string | null) => ({ publication: { findFirst: async () => (estado ? { estado } : null) } });
  const key = { workspaceId: 'w', date: '2026-12-20', slot: 1 };

  it('sem agendamento vale o pedido; com agendamento o dia segue "agendado" e não vira "postado" à mão', async () => {
    expect(await guardedStatus(db(null), key, 'postado')).toBe('postado');
    expect(await guardedStatus(db('agendada'), key, 'pendente')).toBe('agendado');
    await expect(guardedStatus(db('agendada'), key, 'postado')).rejects.toThrow(SCHEDULED_MARK);
  });
});
