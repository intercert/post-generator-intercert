import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { MetaRefusal } from '@/lib/publishing/instagram-meta';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { verifyMediaToken } from '@/lib/publishing/media-token';
import { PLACEHOLDER_IMAGE_PROVIDER } from '@/lib/publishing/constants';
import { approveAndPublish, type DayPost, type PublicationRepo, type PublishArgs } from '@/lib/publishing/publish';
import { encryptToken } from '@/lib/publishing/token-vault';
import type { ContainerStatus, PublicationView, PublishingProvider } from '@/lib/publishing/types';

const TOKEN = 'EAAa-token-de-teste-' + 'p'.repeat(40);
const KEY = Buffer.alloc(32, 8);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64'), PUBLIC_BASE_URL: 'https://painel.exemplo.com.br/' };
const NOW = new Date('2026-12-14T12:00:00Z');
const DATE = '2026-12-20';

function account(over: Partial<StoredAccount> = {}): StoredAccount {
  return { igUserId: '17841400000000001', username: 'intercertsolucoes', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: NOW, ...over };
}

const post = (over: Partial<DayPost> = {}): DayPost => ({ formatId: 'instagram-feed-quadrado', legenda: 'Legenda do post', image: new Uint8Array([1, 2, 3]), imageProvider: 'DALL-E 3', ...over });

function memory(opts: { post?: DayPost | null; blocking?: boolean; blockingAfterClaim?: boolean; claim?: boolean } = {}) {
  const calls: string[] = [];
  const rows = new Map<string, { estado: string; creationId?: string; motivo?: string | null; mediaId?: string }>();
  const calendar: string[] = [];
  const view = (id: string): PublicationView => ({
    id,
    estado: rows.get(id)!.estado as PublicationView['estado'],
    motivo: rows.get(id)!.motivo ?? null,
    mediaId: rows.get(id)!.mediaId ?? null,
    approvedAt: NOW.toISOString(),
    agendadaPara: null,
    publishedAt: null
  });
  const repo: PublicationRepo = {
    postOfDay: async () => (opts.post === undefined ? post() : opts.post),
    blocking: async (_w, _d, _s, exceptId) => ((exceptId ? opts.blockingAfterClaim : opts.blocking) ? 'publicando' : null),
    create: async () => {
      calls.push('create');
      rows.set('pub1', { estado: 'aprovada' });
      return { id: 'pub1' };
    },
    claim: async (id) => {
      calls.push('claim');
      if (opts.claim === false) return false;
      rows.get(id)!.estado = 'publicando';
      return true;
    },
    saveCreationId: async (id, creationId) => {
      calls.push('saveCreationId');
      rows.get(id)!.creationId = creationId;
    },
    markPublished: async ({ id, mediaId }) => {
      calls.push('markPublished');
      Object.assign(rows.get(id)!, { estado: 'publicada', mediaId });
      calendar.push('postado');
      return view(id);
    },
    markFailed: async (id, motivo) => {
      calls.push('markFailed');
      Object.assign(rows.get(id)!, { estado: 'falhou', motivo });
      return view(id);
    },
    latestOfDay: async () => null,
    jpegOf: async () => null,
    due: async () => [],
    stuck: async () => [],
    cancelScheduled: async () => null
  };
  return { repo, calls, rows, calendar };
}

function provider(over: Partial<PublishingProvider> = {}, statuses: ContainerStatus[] = ['FINISHED']) {
  const queue = [...statuses];
  const calls: string[] = [];
  const p: PublishingProvider = {
    verificarConta: vi.fn(),
    lerInsights: vi.fn(),
    lerLimite: vi.fn(async () => {
      calls.push('lerLimite');
      return { usado: 2, total: 100 };
    }),
    criarConteiner: vi.fn(async () => {
      calls.push('criarConteiner');
      return { creationId: 'cont-1' };
    }),
    statusConteiner: vi.fn(async () => {
      calls.push('statusConteiner');
      return { status: queue.length > 1 ? queue.shift()! : queue[0] };
    }),
    publicarConteiner: vi.fn(async () => {
      calls.push('publicarConteiner');
      return { mediaId: 'media-9' };
    }),
    ...over
  };
  return { p, calls };
}

function run(over: Partial<PublishArgs> & { m?: ReturnType<typeof memory>; pv?: PublishingProvider; acc?: StoredAccount | null } = {}) {
  const m = over.m ?? memory();
  const pv = over.pv ?? provider().p;
  const accounts: AccountRepo = {
    find: async () => (over.acc === undefined ? account() : over.acc),
    replace: vi.fn(),
    remove: vi.fn(),
    markState: vi.fn(async () => true)
  };
  return {
    m,
    pv,
    accounts,
    result: approveAndPublish({
      repo: m.repo,
      accounts,
      provider: pv,
      workspaceId: 'w1',
      date: DATE,
      slot: 1,
      env: ENV,
      now: () => NOW,
      toJpeg: async () => new Uint8Array([9, 9]),
      sleep: async () => undefined,
      ...over
    })
  };
}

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

describe('aprovar e publicar agora', () => {
  it('E02-REQ-01/03/06/11: aprova, publica na ordem certa e marca postado', async () => {
    const pr = provider();
    const { m, result } = run({ pv: pr.p });
    const view = await result;
    expect(view.estado).toBe('publicada');
    expect(view.mediaId).toBe('media-9');
    expect(m.calendar).toEqual(['postado']);
    // creation_id gravado antes de publicar (AD-4); limite lido antes de criar o contêiner
    expect(m.calls).toEqual(['create', 'claim', 'saveCreationId', 'markPublished']);
    expect(pr.calls).toEqual(['lerLimite', 'criarConteiner', 'statusConteiner', 'publicarConteiner']);
  });

  it('E02-REQ-04: manda à Meta o endereço assinado e a legenda aprovada', async () => {
    const pr = provider();
    await run({ pv: pr.p }).result;
    const args = vi.mocked(pr.p.criarConteiner).mock.calls[0];
    expect(args[0]).toBe(TOKEN);
    expect(args[2].legenda).toBe('Legenda do post');
    const url = new URL(args[2].imageUrl);
    expect(url.origin).toBe('https://painel.exemplo.com.br');
    const [, , , , id, token] = url.pathname.split('/');
    expect(id).toBe('pub1');
    expect(verifyMediaToken('pub1', token, NOW, ENV)).toBe(true);
    expect(url.pathname).not.toMatch(/\.(png|jpe?g)$/);
  });

  it('a Meta ainda não liberou a imagem (9007): espera e publica de novo, sem duplicar; se não liberar, falha', async () => {
    const naoPronto = new MetaRefusal('A Meta ainda está processando a imagem. (código 9007)', 9007, 'Media ID is not available');
    const publicar = vi.fn(async () => ({ mediaId: 'media-1' })).mockRejectedValueOnce(naoPronto).mockRejectedValueOnce(naoPronto);
    const sleep = vi.fn(async () => undefined);
    await run({ pv: provider({ publicarConteiner: publicar }).p, sleep }).result;
    expect(publicar).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[3000], [5000]]);

    const sempre = vi.fn(async () => {
      throw naoPronto;
    });
    await expect(run({ pv: provider({ publicarConteiner: sempre }).p }).result).rejects.toThrow('9007');
    expect(sempre).toHaveBeenCalledTimes(6);
  });

  it('espera o contêiner ficar pronto antes de publicar', async () => {
    const sleep = vi.fn(async () => undefined);
    const pr = provider({}, ['IN_PROGRESS', 'IN_PROGRESS', 'FINISHED']);
    await run({ pv: pr.p, sleep }).result;
    expect(pr.p.statusConteiner).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('E01-REQ-07: a Meta recusa o token ao publicar: a conta é marcada e o erro segue', async () => {
    const recusa = new MetaRefusal('O token foi recusado pela Meta. Resposta da Meta: Session has expired (código 190)', 190, 'Session has expired');
    const pr = provider({ criarConteiner: vi.fn(async () => { throw recusa; }) });
    const { m, accounts, result } = run({ pv: pr.p });
    const error = await failure(result);
    expect(error.message).toContain('código 190');
    expect(accounts.markState).toHaveBeenCalledWith('w1', expect.any(String), 'vencida', expect.stringContaining('Session has expired'));
    expect(m.rows.get('pub1')).toMatchObject({ estado: 'falhou' });
  });

  it('E01-REQ-07: a recusa já na cota diária (antes de gravar) também marca a conta', async () => {
    const recusa = new MetaRefusal('x (código 190)', 190, 'The user has revoked access');
    const pr = provider({ lerLimite: vi.fn(async () => { throw recusa; }) });
    const { m, accounts, result } = run({ pv: pr.p });
    await failure(result);
    expect(accounts.markState).toHaveBeenCalledWith('w1', expect.any(String), 'revogada', expect.any(String));
    expect(m.calls).not.toContain('create');
  });

  it('E01-REQ-11: recusa de permissão (200) não muda o estado da conta', async () => {
    const pr = provider({ criarConteiner: vi.fn(async () => { throw new MetaRefusal('sem permissão (código 200)', 200, 'Permissions error'); }) });
    const { accounts, result } = run({ pv: pr.p });
    await failure(result);
    expect(accounts.markState).not.toHaveBeenCalled();
  });

  it('E02-REQ-07: a Meta recusa o contêiner, a publicação falha com o motivo e o calendário não muda', async () => {
    const pr = provider({ criarConteiner: vi.fn(async () => { throw new ApiError('A Meta recusou o pedido. (código 9004)', 400); }) });
    const { m, result } = run({ pv: pr.p });
    const error = await failure(result);
    expect(error.message).toContain('código 9004');
    expect(error.status).toBe(400);
    expect(m.rows.get('pub1')).toMatchObject({ estado: 'falhou' });
    expect(m.rows.get('pub1')?.motivo).toContain('código 9004');
    expect(m.calendar).toEqual([]);
  });

  it('INV-4: falha em media_publish deixa o creation_id gravado e a publicação falhou', async () => {
    const pr = provider({ publicarConteiner: vi.fn(async () => { throw new ApiError('A Meta recusou o pedido.', 400); }) });
    const { m, result } = run({ pv: pr.p });
    await failure(result);
    expect(m.rows.get('pub1')).toMatchObject({ estado: 'falhou', creationId: 'cont-1' });
    expect(m.calendar).toEqual([]);
  });

  it('falha de rede em media_publish é ambígua: o motivo manda conferir o Instagram', async () => {
    const pr = provider({ publicarConteiner: vi.fn(async () => { throw new ApiError('Não foi possível falar com a Meta agora.', 502); }) });
    const { m, result } = run({ pv: pr.p });
    const error = await failure(result);
    expect(error.message).toContain('Confira no Instagram');
    expect(m.rows.get('pub1')?.motivo).toContain('Confira no Instagram');
  });

  it('a Meta não termina de processar a imagem: falha por demora (ERROR e tempo esgotado)', async () => {
    const erro = run({ pv: provider({}, ['ERROR']).p });
    expect((await failure(erro.result)).message).toContain('não conseguiu processar');
    const demora = run({ pv: provider({}, ['IN_PROGRESS']).p, maxPolls: 3 });
    const error = await failure(demora.result);
    expect(error.status).toBe(504);
    expect(demora.m.rows.get('pub1')?.estado).toBe('falhou');
  });

  it('INV-2: um erro inesperado vira motivo genérico, sem repetir o conteúdo do erro nem o token', async () => {
    const m = memory();
    m.repo.saveCreationId = async () => {
      throw new Error(`falha do banco com ${TOKEN}`);
    };
    const error = await failure(run({ m }).result);
    expect(error.status).toBe(500);
    expect(error.message).not.toContain(TOKEN);
    expect(m.rows.get('pub1')?.motivo).not.toContain(TOKEN);
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain(TOKEN);
  });

  describe('recusas antes de gravar ou chamar a Meta', () => {
    async function refused(over: Parameters<typeof run>[0], status: number, text: string) {
      const pr = provider();
      const m = over?.m ?? memory();
      const error = await failure(run({ ...over, pv: pr.p, m }).result);
      expect(error.status).toBe(status);
      expect(error.message).toContain(text);
      expect(pr.p.criarConteiner).not.toHaveBeenCalled();
      expect(m.calls).not.toContain('create');
    }

    it('E02-REQ-08: o post já está publicando ou publicada', () => refused({ m: memory({ blocking: true }) }, 409, 'já foi publicado'));
    it('E02-REQ-08: outro pedido pegou a publicação primeiro', async () => {
      const m = memory({ claim: false });
      const pr = provider();
      const error = await failure(run({ m, pv: pr.p }).result);
      expect(error.status).toBe(409);
      expect(pr.p.criarConteiner).not.toHaveBeenCalled();
    });
    it('E02-REQ-08: dois cliques juntos: a segunda checagem, depois de reservar, pega o outro e desiste', async () => {
      const m = memory({ blockingAfterClaim: true });
      const pr = provider();
      const error = await failure(run({ m, pv: pr.p }).result);
      expect(error.status).toBe(409);
      expect(pr.p.criarConteiner).not.toHaveBeenCalled();
      expect(m.rows.get('pub1')?.estado).toBe('falhou');
    });
    it('E02-REQ-09: limite diário esgotado', async () => {
      const pr = provider({ lerLimite: vi.fn(async () => ({ usado: 100, total: 100 })) });
      const m = memory();
      const error = await failure(run({ pv: pr.p, m }).result);
      expect(error.status).toBe(429);
      expect(error.message).toContain('daqui a até 24 horas');
      expect(pr.p.criarConteiner).not.toHaveBeenCalled();
      expect(m.calls).not.toContain('create');
    });
    it('sem conta conectada', () => refused({ acc: null }, 400, 'Conecte o Instagram'));
    it('conta vencida ou revogada', async () => {
      await refused({ acc: account({ estado: 'vencida' }) }, 400, 'vencida');
      await refused({ acc: account({ estado: 'revogada' }) }, 400, 'revogada');
    });
    it('sem PUBLIC_BASE_URL ou sem HTTPS', async () => {
      await refused({ env: { ...ENV, PUBLIC_BASE_URL: '' } }, 503, 'endereço público');
      await refused({ env: { ...ENV, PUBLIC_BASE_URL: 'http://localhost:3000' } }, 503, 'endereço público');
    });
    it('E01-REQ-09: sem a chave de cifra', () => refused({ env: { PUBLIC_BASE_URL: ENV.PUBLIC_BASE_URL } }, 503, 'proteção do token'));
    it('sem post salvo no dia', () => refused({ m: memory({ post: null }) }, 404, 'ainda não tem post'));
    it('formato de outra rede não é publicado', () => refused({ m: memory({ post: post({ formatId: 'facebook-story' }) }) }, 400, 'feed'));
    it('R-22: post salvo com a foto padrão antiga não se publica', () =>
      refused({ m: memory({ post: post({ imageProvider: PLACEHOLDER_IMAGE_PROVIDER }) }) }, 400, 'foto padrão antiga'));
    it('legenda acima de 2.200 caracteres', () => refused({ m: memory({ post: post({ legenda: 'a'.repeat(2201) }) }) }, 400, '2200'));
    it('a conversão do JPEG falha', async () => {
      const m = memory();
      const error = await failure(run({ m, toJpeg: async () => { throw new Error('arquivo corrompido'); } }).result);
      expect(error.status).toBe(400);
      expect(error.message).toContain('JPEG');
      expect(m.calls).not.toContain('create');
    });
  });
});
