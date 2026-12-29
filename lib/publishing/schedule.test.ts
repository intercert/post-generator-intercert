import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { MetaRefusal } from '@/lib/publishing/instagram-meta';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import type { DayPost, DuePublication, PublicationRepo, StuckPublication } from '@/lib/publishing/publish';
import {
  LATE_LIMIT_MS,
  MAX_DUE_PER_RUN,
  MIN_LEAD_MS,
  STUCK_AFTER_MS,
  STUCK_GIVE_UP_MS,
  cancelSchedule,
  runScheduledJob,
  schedulePost
} from '@/lib/publishing/schedule';
import { encryptToken } from '@/lib/publishing/token-vault';
import type { ContainerStatus, PublicationEstado, PublicationView, PublishingProvider } from '@/lib/publishing/types';

const KEY = Buffer.alloc(32, 8);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64'), PUBLIC_BASE_URL: 'https://painel.exemplo.com.br' };
const NOW = new Date('2026-12-15T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const DATE = '2026-12-20';
const TOKEN_1 = 'EAAa-token-empresa-1-' + 'a'.repeat(40);
const TOKEN_2 = 'EAAa-token-empresa-2-' + 'b'.repeat(40);

interface Row {
  id: string;
  workspaceId: string;
  date: string;
  slot: number;
  igUserId: string;
  legenda: string;
  story: boolean;
  estado: PublicationEstado;
  creationId: string | null;
  mediaId: string | null;
  motivo: string | null;
  approvedAt: Date;
  agendadaPara: Date | null;
  publishedAt: Date | null;
  updatedAt: Date;
}

function memory() {
  const rows: Row[] = [];
  const calendar: Array<{ workspaceId: string; date: string; slot: number }> = [];
  let seq = 0;
  const post: DayPost = { formatId: 'instagram-feed-quadrado', legenda: 'Legenda do post', image: new Uint8Array([1, 2, 3]), imageProvider: 'DALL-E 3' };
  const view = (r: Row): PublicationView => ({
    id: r.id,
    estado: r.estado,
    motivo: r.motivo,
    mediaId: r.mediaId,
    approvedAt: r.approvedAt.toISOString(),
    agendadaPara: r.agendadaPara ? r.agendadaPara.toISOString() : null,
    publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null
  });
  const get = (id: string) => rows.find((r) => r.id === id)!;
  const repo: PublicationRepo = {
    postOfDay: async () => post,
    blocking: async (w, d, s, exceptId) =>
      rows.find((r) => r.workspaceId === w && r.date === d && r.slot === s && r.id !== exceptId && ['publicando', 'publicada', 'agendada'].includes(r.estado))?.estado ?? null,
    create: async (workspaceId, data) => {
      const id = `pub${++seq}`;
      rows.push({
        id,
        workspaceId,
        date: data.date,
        slot: data.slot,
        igUserId: data.igUserId,
        legenda: data.legenda,
        story: data.story,
        estado: data.agendadaPara ? 'agendada' : 'aprovada',
        creationId: null,
        mediaId: null,
        motivo: null,
        approvedAt: data.approvedAt,
        agendadaPara: data.agendadaPara ?? null,
        publishedAt: null,
        updatedAt: NOW
      });
      return { id };
    },
    claim: async (id, from = 'aprovada') => {
      const r = get(id);
      if (r.estado !== from) return false;
      r.estado = 'publicando';
      r.updatedAt = NOW;
      return true;
    },
    saveCreationId: async (id, creationId) => {
      get(id).creationId = creationId;
    },
    markPublished: async ({ workspaceId, id, date, slot, mediaId, publishedAt }) => {
      Object.assign(get(id), { estado: 'publicada', mediaId, publishedAt, motivo: null });
      calendar.push({ workspaceId, date, slot });
      return view(get(id));
    },
    markFailed: async (id, motivo) => {
      Object.assign(get(id), { estado: 'falhou', motivo });
      return view(get(id));
    },
    latestOfDay: async (w, d, s) => {
      const r = [...rows].reverse().find((x) => x.workspaceId === w && x.date === d && x.slot === s);
      return r ? view(r) : null;
    },
    jpegOf: async () => null,
    due: async (now, limit): Promise<DuePublication[]> =>
      rows
        .filter((r) => r.estado === 'agendada' && r.agendadaPara !== null && r.agendadaPara <= now)
        .sort((a, b) => a.agendadaPara!.getTime() - b.agendadaPara!.getTime())
        .slice(0, limit)
        .map((r) => ({ id: r.id, workspaceId: r.workspaceId, date: r.date, slot: r.slot, igUserId: r.igUserId, legenda: r.legenda, agendadaPara: r.agendadaPara!, creationId: r.creationId, story: r.story })),
    stuck: async (before, limit): Promise<StuckPublication[]> =>
      rows
        .filter((r) => r.estado === 'publicando' && r.updatedAt < before)
        .slice(0, limit)
        .map((r) => ({ id: r.id, workspaceId: r.workspaceId, date: r.date, slot: r.slot, igUserId: r.igUserId, creationId: r.creationId, updatedAt: r.updatedAt })),
    cancelScheduled: async (workspaceId, id) => {
      const r = rows.find((x) => x.id === id && x.workspaceId === workspaceId && x.estado === 'agendada');
      if (!r) return null;
      Object.assign(r, { estado: 'aprovada', agendadaPara: null });
      return view(r);
    }
  };
  /** Cria direto uma publicação em qualquer estado, para montar o cenário. */
  const seed = (over: Partial<Row> & { id?: string } = {}): Row => {
    const r: Row = {
      id: `pub${++seq}`,
      workspaceId: 'w1',
      date: DATE,
      slot: 1,
      igUserId: 'ig-1',
      legenda: 'Legenda do post',
      story: false,
      estado: 'agendada',
      creationId: null,
      mediaId: null,
      motivo: null,
      approvedAt: NOW,
      agendadaPara: new Date(NOW.getTime() - 1 * MIN),
      publishedAt: null,
      updatedAt: NOW,
      ...over
    };
    rows.push(r);
    return r;
  };
  return { repo, rows, calendar, seed, get, post };
}

function accountsFor(map: Record<string, StoredAccount | null>): AccountRepo {
  return { find: async (w) => map[w] ?? null, replace: vi.fn(), remove: vi.fn(), markState: vi.fn(async () => true) };
}
const account = (igUserId: string, token: string, over: Partial<StoredAccount> = {}): StoredAccount => ({
  igUserId,
  username: 'conta',
  tokenCifrado: encryptToken(token, KEY),
  estado: 'conectada',
  motivo: null,
  createdAt: NOW,
  ...over
});

function provider(over: Partial<PublishingProvider> = {}, statuses: ContainerStatus[] = ['FINISHED']) {
  const queue = [...statuses];
  const p: PublishingProvider = {
    verificarConta: vi.fn(),
    lerInsights: vi.fn(),
    lerLimite: vi.fn(async () => ({ usado: 1, total: 100 })),
    criarConteiner: vi.fn(async () => ({ creationId: 'cont-1' })),
    statusConteiner: vi.fn(async () => ({ status: queue.length > 1 ? queue.shift()! : queue[0] })),
    publicarConteiner: vi.fn(async () => ({ mediaId: 'media-9' })),
    ...over
  };
  return p;
}

const now = () => NOW;
const toJpeg = async () => new Uint8Array([9, 9]);
const sleep = async () => undefined;
const OK_ACCOUNTS = { w1: account('ig-1', TOKEN_1) };

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('deveria ter falhado');
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('agendar (E02-REQ-12)', () => {
  const run = (m: ReturnType<typeof memory>, agendarPara: unknown, accounts = accountsFor(OK_ACCOUNTS)) =>
    schedulePost({ repo: m.repo, accounts, workspaceId: 'w1', date: DATE, slot: 1, agendarPara, env: ENV, now, toJpeg });

  it('guarda a publicação como agendada com o horário, sem falar com a Meta', async () => {
    const m = memory();
    const when = new Date(NOW.getTime() + HOUR).toISOString();
    const view = await run(m, when);
    expect(view).toMatchObject({ estado: 'agendada', agendadaPara: when });
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0]).toMatchObject({ workspaceId: 'w1', igUserId: 'ig-1', legenda: 'Legenda do post' });
  });

  it('aceita um horário com fuso e guarda como instante', async () => {
    const m = memory();
    const view = await run(m, '2026-12-15T10:00:00-03:00'.replace('10:00', '13:30'));
    expect(view.agendadaPara).toBe(new Date('2026-12-15T13:30:00-03:00').toISOString());
  });

  it('recusa horário ruim e nada é gravado', async () => {
    for (const bad of [undefined, 42, 'amanhã', '', new Date(NOW.getTime() - HOUR).toISOString(), new Date(NOW.getTime() + MIN_LEAD_MS - 1000).toISOString(), new Date(NOW.getTime() + 400 * 24 * HOUR).toISOString()]) {
      const m = memory();
      expect((await failure(run(m, bad))).status, String(bad)).toBe(400);
      expect(m.rows).toHaveLength(0);
    }
  });

  it('o horário exato de 5 minutos à frente vale', async () => {
    const m = memory();
    await expect(run(m, new Date(NOW.getTime() + MIN_LEAD_MS).toISOString())).resolves.toMatchObject({ estado: 'agendada' });
  });

  it('post já agendado ou publicado: 409, e a mensagem diz o porquê', async () => {
    const m = memory();
    m.seed({ estado: 'agendada', agendadaPara: new Date(NOW.getTime() + HOUR) });
    const agendado = await failure(run(m, new Date(NOW.getTime() + 2 * HOUR).toISOString()));
    expect(agendado.status).toBe(409);
    expect(agendado.message).toContain('já está agendado');

    const m2 = memory();
    m2.seed({ estado: 'publicada' });
    expect((await failure(run(m2, new Date(NOW.getTime() + HOUR).toISOString()))).message).toContain('já foi publicado');
  });

  it('as mesmas guardas da 2.1: sem conta, sem PUBLIC_BASE_URL', async () => {
    const when = new Date(NOW.getTime() + HOUR).toISOString();
    expect((await failure(run(memory(), when, accountsFor({})))).message).toContain('Conecte o Instagram');
    const m = memory();
    const error = await failure(
      schedulePost({ repo: m.repo, accounts: accountsFor(OK_ACCOUNTS), workspaceId: 'w1', date: DATE, slot: 1, agendarPara: when, env: { ...ENV, PUBLIC_BASE_URL: '' }, now, toJpeg })
    );
    expect(error.status).toBe(503);
    expect(m.rows).toHaveLength(0);
  });

  it('post apagado enquanto a imagem era convertida: 409 e nada fica agendado', async () => {
    const m = memory();
    const original = m.repo.postOfDay;
    let calls = 0;
    m.repo.postOfDay = async (...args) => (++calls === 1 ? original(...args) : null);
    const error = await failure(run(m, new Date(NOW.getTime() + HOUR).toISOString()));
    expect(error.status).toBe(409);
    expect(m.rows[0].estado).toBe('falhou');
  });

  it('dois pedidos juntos: o segundo, ao se ver com outro, desiste', async () => {
    const m = memory();
    const original = m.repo.blocking;
    let calls = 0;
    m.repo.blocking = async (...args) => (++calls === 1 ? original(...args) : 'agendada');
    const error = await failure(run(m, new Date(NOW.getTime() + HOUR).toISOString()));
    expect(error.status).toBe(409);
    expect(m.rows[0].estado).toBe('falhou');
  });
});

describe('cancelar agendamento (E02-REQ-16)', () => {
  it('devolve a agendada a aprovada, sem horário', async () => {
    const m = memory();
    const r = m.seed({ estado: 'agendada', agendadaPara: new Date(NOW.getTime() + HOUR) });
    const view = await cancelSchedule(m.repo, 'w1', r.id);
    expect(view).toMatchObject({ estado: 'aprovada', agendadaPara: null });
  });

  it('o job não publica uma agendada cancelada', async () => {
    const m = memory();
    const r = m.seed({ estado: 'agendada' });
    await cancelSchedule(m.repo, 'w1', r.id);
    const p = provider();
    const summary = await runScheduledJob({ repo: m.repo, accounts: accountsFor(OK_ACCOUNTS), provider: p, env: ENV, now, sleep });
    expect(summary).toMatchObject({ publicadas: 0, falhas: 0 });
    expect(p.criarConteiner).not.toHaveBeenCalled();
  });

  it('não cancela o que já está publicando, publicado ou é de outra empresa', async () => {
    for (const estado of ['publicando', 'publicada', 'falhou', 'aprovada'] as const) {
      const m = memory();
      const r = m.seed({ estado });
      expect((await failure(cancelSchedule(m.repo, 'w1', r.id))).status, estado).toBe(409);
      expect(m.get(r.id).estado).toBe(estado);
    }
    const m = memory();
    const r = m.seed({ estado: 'agendada', workspaceId: 'w2' });
    expect((await failure(cancelSchedule(m.repo, 'w1', r.id))).status).toBe(409);
    expect(m.get(r.id).estado).toBe('agendada');
  });
});

describe('job de agendadas', () => {
  const job = (m: ReturnType<typeof memory>, p: PublishingProvider, accounts = accountsFor(OK_ACCOUNTS), extra: Record<string, unknown> = {}) =>
    runScheduledJob({ repo: m.repo, accounts, provider: p, env: ENV, now, sleep, ...extra });

  it('E02-REQ-13: publica a agendada que venceu, como na 2.1, e marca postado', async () => {
    const m = memory();
    const r = m.seed({});
    const p = provider();
    const summary = await job(m, p);
    expect(summary).toEqual({ publicadas: 1, falhas: 0, adiadas: 0, fechadas: 0, aguardando: 0 });
    expect(m.get(r.id)).toMatchObject({ estado: 'publicada', mediaId: 'media-9', creationId: 'cont-1', publishedAt: NOW });
    expect(m.calendar).toEqual([{ workspaceId: 'w1', date: DATE, slot: 1 }]);
    expect(vi.mocked(p.criarConteiner).mock.calls[0][0]).toBe(TOKEN_1);
    expect(vi.mocked(p.criarConteiner).mock.calls[0][2].imageUrl).toMatch(new RegExp(`^https://painel\\.exemplo\\.com\\.br/api/public/media/${r.id}/`));
  });

  it('E02-REQ-13: a que ainda não venceu fica quieta', async () => {
    const m = memory();
    const r = m.seed({ agendadaPara: new Date(NOW.getTime() + 10 * MIN) });
    const p = provider();
    expect(await job(m, p)).toEqual({ publicadas: 0, falhas: 0, adiadas: 0, fechadas: 0, aguardando: 0 });
    expect(m.get(r.id).estado).toBe('agendada');
    expect(p.lerLimite).not.toHaveBeenCalled();
  });

  it('INV-3: duas empresas, cada uma com a própria conta; a falha de uma não impede a outra', async () => {
    const m = memory();
    const a = m.seed({ workspaceId: 'w1', igUserId: 'ig-1', date: '2026-12-20', agendadaPara: new Date(NOW.getTime() - 3 * MIN) });
    const b = m.seed({ workspaceId: 'w2', igUserId: 'ig-2', date: '2026-12-20', agendadaPara: new Date(NOW.getTime() - 2 * MIN) });
    const c = m.seed({ workspaceId: 'w3', igUserId: 'ig-3', date: '2026-12-20', agendadaPara: new Date(NOW.getTime() - 1 * MIN) });
    const p = provider();
    const accounts = accountsFor({ w1: account('ig-1', TOKEN_1), w2: account('ig-2', TOKEN_2) });
    const summary = await job(m, p, accounts);
    expect(summary).toMatchObject({ publicadas: 2, falhas: 1 });
    expect(m.get(a.id).estado).toBe('publicada');
    expect(m.get(b.id).estado).toBe('publicada');
    expect(m.get(c.id)).toMatchObject({ estado: 'falhou' });
    expect(m.get(c.id).motivo).toContain('Conecte o Instagram');
    const tokens = vi.mocked(p.criarConteiner).mock.calls.map((call) => call[0]);
    expect(tokens).toEqual([TOKEN_1, TOKEN_2]);
    expect(m.calendar.map((x) => x.workspaceId)).toEqual(['w1', 'w2']);
  });

  it('E02-REQ-15: a Meta recusa, a publicação falha com o motivo e não é tentada de novo', async () => {
    const m = memory();
    const r = m.seed({});
    const p = provider({ criarConteiner: vi.fn(async () => { throw new ApiError('A Meta recusou o pedido. (código 9004)', 400); }) });
    expect(await job(m, p)).toMatchObject({ publicadas: 0, falhas: 1 });
    expect(m.get(r.id)).toMatchObject({ estado: 'falhou' });
    expect(m.get(r.id).motivo).toContain('código 9004');
    expect(m.calendar).toHaveLength(0);

    const again = provider();
    expect(await job(m, again)).toMatchObject({ publicadas: 0, falhas: 0 });
    expect(again.criarConteiner).not.toHaveBeenCalled();
  });

  it('E01-REQ-07: a Meta recusa o token na hora de publicar a agendada: a conta é marcada', async () => {
    const m = memory();
    const r = m.seed({});
    const accounts = accountsFor(OK_ACCOUNTS);
    const p = provider({ criarConteiner: vi.fn(async () => { throw new MetaRefusal('recusado (código 190)', 190, 'Session has expired'); }) });
    expect(await job(m, p, accounts)).toMatchObject({ publicadas: 0, falhas: 1 });
    expect(m.get(r.id)).toMatchObject({ estado: 'falhou' });
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK_ACCOUNTS.w1.tokenCifrado, 'vencida', expect.stringContaining('código 190'));
  });

  it('E01-REQ-07: a recusa já ao ler o limite diário marca a conta e falha a agendada', async () => {
    const m = memory();
    m.seed({});
    const accounts = accountsFor(OK_ACCOUNTS);
    const p = provider({ lerLimite: vi.fn(async () => { throw new MetaRefusal('recusado (código 190)', 190, 'revoked'); }) });
    expect(await job(m, p, accounts)).toMatchObject({ falhas: 1 });
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK_ACCOUNTS.w1.tokenCifrado, 'revogada', expect.any(String));
  });

  it('E02-REQ-15: passou de 6 horas da hora marcada, falha sem publicar', async () => {
    const m = memory();
    const r = m.seed({ agendadaPara: new Date(NOW.getTime() - LATE_LIMIT_MS - MIN) });
    const p = provider();
    expect(await job(m, p)).toMatchObject({ publicadas: 0, falhas: 1 });
    expect(m.get(r.id).motivo).toContain('Passou da hora');
    expect(p.criarConteiner).not.toHaveBeenCalled();
  });

  it('com 5 horas e 59 minutos de atraso ainda publica', async () => {
    const m = memory();
    const r = m.seed({ agendadaPara: new Date(NOW.getTime() - LATE_LIMIT_MS + MIN) });
    expect(await job(m, provider())).toMatchObject({ publicadas: 1 });
    expect(m.get(r.id).estado).toBe('publicada');
  });

  it('limite diário esgotado: fica agendada e publica na rodada seguinte', async () => {
    const m = memory();
    const r = m.seed({});
    const cheio = provider({ lerLimite: vi.fn(async () => ({ usado: 100, total: 100 })) });
    expect(await job(m, cheio)).toMatchObject({ adiadas: 1, publicadas: 0, falhas: 0 });
    expect(m.get(r.id).estado).toBe('agendada');
    expect(cheio.criarConteiner).not.toHaveBeenCalled();

    expect(await job(m, provider())).toMatchObject({ publicadas: 1 });
  });

  it('a Meta recusa o token ao ler o limite: falha; fora do ar: adia', async () => {
    const m = memory();
    const r = m.seed({});
    const recusa = provider({ lerLimite: vi.fn(async () => { throw new ApiError('O token foi recusado pela Meta. (código 190)', 400); }) });
    expect(await job(m, recusa)).toMatchObject({ falhas: 1 });
    expect(m.get(r.id).motivo).toContain('código 190');

    const m2 = memory();
    const r2 = m2.seed({});
    const fora = provider({ lerLimite: vi.fn(async () => { throw new ApiError('Não foi possível falar com a Meta agora.', 502); }) });
    expect(await job(m2, fora)).toMatchObject({ adiadas: 1, falhas: 0 });
    expect(m2.get(r2.id).estado).toBe('agendada');
  });

  it('a conta mudou depois de agendar: falha com explicação', async () => {
    const m = memory();
    const r = m.seed({ igUserId: 'ig-antiga' });
    const p = provider();
    expect(await job(m, p)).toMatchObject({ falhas: 1 });
    expect(m.get(r.id).motivo).toContain('mudou depois do agendamento');
    expect(p.criarConteiner).not.toHaveBeenCalled();
  });

  it('post apagado ou movido depois de agendar: falha sem falar com a Meta', async () => {
    const m = memory();
    const r = m.seed({});
    m.repo.postOfDay = async () => null;
    const p = provider();
    expect(await job(m, p)).toMatchObject({ publicadas: 0, falhas: 1 });
    expect(m.get(r.id).motivo).toContain('apagado ou mudou de dia');
    expect(p.criarConteiner).not.toHaveBeenCalled();
  });

  it('conta vencida: falha sem chamar a Meta', async () => {
    const m = memory();
    const r = m.seed({});
    const p = provider();
    await job(m, p, accountsFor({ w1: account('ig-1', TOKEN_1, { estado: 'vencida' }) }));
    expect(m.get(r.id).motivo).toContain('vencida');
    expect(p.criarConteiner).not.toHaveBeenCalled();
  });

  it('INV-1: o job nunca cria nem aprova; só mexe no que estava agendado', async () => {
    const m = memory();
    const rascunho = m.seed({ estado: 'rascunho', agendadaPara: null });
    const aprovada = m.seed({ estado: 'aprovada', agendadaPara: null, date: '2026-12-21' });
    const agendada = m.seed({ date: '2026-12-22' });
    await job(m, provider());
    expect(m.rows).toHaveLength(3);
    expect(m.get(rascunho.id).estado).toBe('rascunho');
    expect(m.get(aprovada.id).estado).toBe('aprovada');
    expect(m.get(agendada.id).estado).toBe('publicada');
  });

  it('limita cada rodada, das mais antigas às mais novas', async () => {
    const m = memory();
    const all = Array.from({ length: MAX_DUE_PER_RUN + 2 }, (_, i) =>
      m.seed({ date: `2026-12-${20 + i}`, agendadaPara: new Date(NOW.getTime() - (MAX_DUE_PER_RUN + 3 - i) * MIN) })
    );
    expect(await job(m, provider())).toMatchObject({ publicadas: MAX_DUE_PER_RUN });
    expect(all.slice(0, MAX_DUE_PER_RUN).every((r) => m.get(r.id).estado === 'publicada')).toBe(true);
    expect(all.slice(MAX_DUE_PER_RUN).every((r) => m.get(r.id).estado === 'agendada')).toBe(true);
  });

  it('sem PUBLIC_BASE_URL ou sem chave o job recusa a rodada (nada é publicado)', async () => {
    const m = memory();
    const r = m.seed({});
    expect((await failure(job(m, provider(), accountsFor(OK_ACCOUNTS), { env: { ...ENV, PUBLIC_BASE_URL: '' } }))).status).toBe(503);
    expect(m.get(r.id).estado).toBe('agendada');
  });

  it('INV-2: um erro inesperado não deixa o token no log nem no motivo', async () => {
    const m = memory();
    const r = m.seed({});
    m.repo.saveCreationId = async () => {
      throw new Error(`falha com ${TOKEN_1}`);
    };
    await job(m, provider());
    expect(m.get(r.id).estado).toBe('falhou');
    expect(m.get(r.id).motivo).not.toContain(TOKEN_1);
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain(TOKEN_1);
  });
});

describe('job: publicações presas em publicando (E02-REQ-17)', () => {
  const stale = (over: Partial<Row> = {}) => ({ estado: 'publicando' as const, agendadaPara: null, creationId: 'cont-1', updatedAt: new Date(NOW.getTime() - STUCK_AFTER_MS - MIN), ...over });
  const job = (m: ReturnType<typeof memory>, p: PublishingProvider) => runScheduledJob({ repo: m.repo, accounts: accountsFor(OK_ACCOUNTS), provider: p, env: ENV, now, sleep });

  it('E01-REQ-07: a recusa do token ao fechar uma presa também marca a conta', async () => {
    const m = memory();
    m.seed({ estado: 'publicando', creationId: 'cont-1', updatedAt: new Date(NOW.getTime() - 20 * 60 * 1000) });
    const accounts = accountsFor(OK_ACCOUNTS);
    const p = provider({ statusConteiner: vi.fn(async () => { throw new MetaRefusal('recusado (código 190)', 190, 'Session has expired'); }) });
    await runScheduledJob({ repo: m.repo, accounts, provider: p, env: ENV, now, sleep });
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK_ACCOUNTS.w1.tokenCifrado, 'vencida', expect.any(String));
  });

  it('contêiner pronto: publica e fecha como publicada', async () => {
    const m = memory();
    const r = m.seed(stale());
    const p = provider({}, ['FINISHED']);
    expect(await job(m, p)).toMatchObject({ fechadas: 1 });
    expect(m.get(r.id)).toMatchObject({ estado: 'publicada', mediaId: 'media-9' });
    expect(m.calendar).toHaveLength(1);
    expect(p.publicarConteiner).toHaveBeenCalledTimes(1);
  });

  it('contêiner já publicado na Meta: fecha como publicada sem publicar de novo', async () => {
    const m = memory();
    const r = m.seed(stale());
    const p = provider({}, ['PUBLISHED']);
    await job(m, p);
    expect(m.get(r.id)).toMatchObject({ estado: 'publicada', mediaId: null });
    expect(p.publicarConteiner).not.toHaveBeenCalled();
    expect(m.calendar).toHaveLength(1);
  });

  it('contêiner com erro ou expirado: falhou, calendário intacto', async () => {
    for (const status of ['ERROR', 'EXPIRED'] as const) {
      const m = memory();
      const r = m.seed(stale());
      await job(m, provider({}, [status]));
      expect(m.get(r.id).estado, status).toBe('falhou');
      expect(m.calendar).toHaveLength(0);
    }
  });

  it('sem contêiner: falhou com explicação, sem chamar a Meta', async () => {
    const m = memory();
    const r = m.seed(stale({ creationId: null }));
    const p = provider();
    await job(m, p);
    expect(m.get(r.id).motivo).toContain('não chegou a criar o contêiner');
    expect(p.statusConteiner).not.toHaveBeenCalled();
  });

  it('ainda processando: espera; depois de uma hora desiste', async () => {
    const m = memory();
    const r = m.seed(stale());
    expect(await job(m, provider({}, ['IN_PROGRESS']))).toMatchObject({ aguardando: 1, fechadas: 0 });
    expect(m.get(r.id).estado).toBe('publicando');

    const m2 = memory();
    const r2 = m2.seed(stale({ updatedAt: new Date(NOW.getTime() - STUCK_GIVE_UP_MS - MIN) }));
    await job(m2, provider({}, ['IN_PROGRESS']));
    expect(m2.get(r2.id).estado).toBe('falhou');
  });

  it('uma que acabou de começar não é tocada', async () => {
    const m = memory();
    const r = m.seed(stale({ updatedAt: new Date(NOW.getTime() - 2 * MIN) }));
    const p = provider();
    await job(m, p);
    expect(m.get(r.id).estado).toBe('publicando');
    expect(p.statusConteiner).not.toHaveBeenCalled();
  });

  it('publicar o contêiner pronto falha por rede: falhou, mandando conferir o Instagram', async () => {
    const m = memory();
    const r = m.seed(stale());
    const p = provider({ publicarConteiner: vi.fn(async () => { throw new ApiError('Não foi possível falar com a Meta agora.', 502); }) });
    await job(m, p);
    expect(m.get(r.id).estado).toBe('falhou');
    expect(m.get(r.id).motivo).toContain('Confira no Instagram');
  });

  it('a Meta fora do ar ao consultar: continua presa, sem derrubar a rodada', async () => {
    const m = memory();
    const r = m.seed(stale());
    const p = provider({ statusConteiner: vi.fn(async () => { throw new ApiError('Não foi possível falar com a Meta agora.', 502); }) });
    expect(await job(m, p)).toMatchObject({ aguardando: 1 });
    expect(m.get(r.id).estado).toBe('publicando');
  });
});
