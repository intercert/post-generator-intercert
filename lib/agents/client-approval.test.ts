// A aprovação do cliente por link: o código nunca é guardado, o link vale por um tempo e para um item, o 404 é igual para
// os três casos, o 410 vem depois da resposta e o cliente só vê uma lista fechada de campos. Sem banco, rede nem chave de API.
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import {
  ADJUST_COMMENT_MIN,
  COMMENT_MAX,
  DEFAULT_VALIDITY_DAYS,
  LinkAnsweredError,
  MAX_VALIDITY_DAYS,
  cancelLink,
  clientIp,
  createApprovalGuard,
  createLink,
  hashCode,
  linkImage,
  linkStatus,
  lookup,
  openLink,
  parseTarget,
  plainText,
  respond,
  statusByTask,
  type ApprovalDeps,
  type ClientView
} from '@/lib/agents/client-approval';
import { itemKey, memoryApprovalRepo, memorySource, type MemoryApprovalRepo, type MemorySource } from '@/lib/agents/client-approval-memory';

const WS = 'ws-1';
const DAY = 24 * 60 * 60 * 1000;
const START = new Date('2026-12-17T12:00:00.000Z');

const VIEW: ClientView = { cliente: 'Intercert', titulo: 'Certificado A1 em dia', legenda: 'Renove antes de vencer.', hashtags: ['#certificado'], temImagem: true };

let repo: MemoryApprovalRepo;
let source: MemorySource;
let clock: { now: Date };
let deps: ApprovalDeps;

beforeEach(() => {
  repo = memoryApprovalRepo();
  source = memorySource();
  clock = { now: new Date(START) };
  deps = { repo, source, now: () => clock.now };
  source.items.set(itemKey(WS, { taskId: 't1' }), VIEW);
  source.items.set(itemKey(WS, { taskId: 't2' }), { ...VIEW, titulo: 'Outro post' });
  source.items.set(itemKey(WS, { date: '2026-12-20', slot: 1 }), VIEW);
  source.images.set(itemKey(WS, { taskId: 't1' }), { bytes: new Uint8Array([137, 80, 78, 71]), type: 'image/png' });
});

const advance = (ms: number) => (clock.now = new Date(clock.now.getTime() + ms));
const catchError = async (run: () => Promise<unknown>): Promise<ApiError> => {
  try {
    await run();
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('Era esperado um erro.');
};

describe('createLink: o código e o hash', () => {
  it('gera 32 bytes aleatórios em base64url e guarda só o SHA-256 em hexadecimal', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    expect(codigo).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(codigo, 'base64url')).toHaveLength(32);
    const [row] = repo.rows;
    expect(row.tokenHash).toBe(createHash('sha256').update(codigo).digest('hex'));
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('o código nunca é gravado: nenhum campo da linha o contém', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    expect(JSON.stringify(repo.rows)).not.toContain(codigo);
  });

  it('dois links têm códigos diferentes', async () => {
    const a = await createLink(deps, WS, { taskId: 't1' });
    const b = await createLink(deps, WS, { taskId: 't2' });
    expect(a.codigo).not.toBe(b.codigo);
  });

  it('valida por 7 dias por padrão e aceita de 1 a 30', async () => {
    const padrao = await createLink(deps, WS, { taskId: 't1' });
    expect(padrao.expiraEm.getTime() - START.getTime()).toBe(DEFAULT_VALIDITY_DAYS * DAY);
    const um = await createLink(deps, WS, { taskId: 't1', dias: 1 });
    expect(um.expiraEm.getTime() - START.getTime()).toBe(DAY);
    const max = await createLink(deps, WS, { taskId: 't1', dias: MAX_VALIDITY_DAYS });
    expect(max.expiraEm.getTime() - START.getTime()).toBe(30 * DAY);
  });

  it('recusa validade fora de 1 a 30 dias, quebrada ou em texto', async () => {
    for (const dias of [0, 31, -1, 1.5, '7', Number.NaN]) {
      const err = await catchError(() => createLink(deps, WS, { taskId: 't1', dias }));
      expect(err.status, String(dias)).toBe(400);
    }
    expect(repo.rows).toHaveLength(0);
  });

  it('um link ativo por item: criar outro cancela o anterior (e só dele)', async () => {
    const first = await createLink(deps, WS, { taskId: 't1' });
    const other = await createLink(deps, WS, { taskId: 't2' });
    const second = await createLink(deps, WS, { taskId: 't1' });
    expect((await catchError(() => lookup(deps, first.codigo))).status).toBe(404);
    expect((await lookup(deps, second.codigo)).titulo).toBe(VIEW.titulo);
    expect((await lookup(deps, other.codigo)).titulo).toBe('Outro post');
    expect(repo.rows.filter((r) => r.taskId === 't1').map((r) => r.estado)).toEqual(['cancelado', 'aguardando']);
  });

  it('funciona para um post do calendário (dia e posição) e a regra de um ativo vale também', async () => {
    const a = await createLink(deps, WS, { date: '2026-12-20', slot: 1 });
    const b = await createLink(deps, WS, { date: '2026-12-20', slot: 1 });
    expect((await catchError(() => lookup(deps, a.codigo))).status).toBe(404);
    expect((await lookup(deps, b.codigo)).cliente).toBe('Intercert');
  });

  it('recusa um item que não existe ou de outra empresa, sem criar linha', async () => {
    expect((await catchError(() => createLink(deps, WS, { taskId: 'nao-existe' }))).status).toBe(404);
    expect((await catchError(() => createLink(deps, 'ws-outra', { taskId: 't1' }))).status).toBe(404);
    expect(repo.rows).toHaveLength(0);
  });

  it('exige exatamente um item: tarefa OU dia e posição', async () => {
    for (const input of [{}, { taskId: 't1', date: '2026-12-20', slot: 1 }, { date: '2026-12-20' }, { slot: 1 }, { date: '20/12/2026', slot: 1 }, { date: '2026-12-20', slot: 3 }, { taskId: 'a b' }, { taskId: 7 }]) {
      expect((await catchError(() => createLink(deps, WS, input))).status, JSON.stringify(input)).toBe(400);
    }
  });

  it('parseTarget aceita a posição como texto de uma query', () => {
    expect(parseTarget({ date: '2026-12-20', slot: '2' })).toEqual({ date: '2026-12-20', slot: 2 });
  });
});

describe('lookup: o que o cliente vê', () => {
  it('devolve só a lista fechada de campos', async () => {
    // A fonte devolve campos a mais de propósito: eles não podem passar
    source.items.set(itemKey(WS, { taskId: 't1' }), { ...VIEW, id: 'cuid123', custoUsd: 0.04, provider: 'gemini', nota: 'interna', token: 'EAAB', taskId: 't1', workspaceId: WS } as ClientView);
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    const view = await lookup(deps, codigo);
    expect(Object.keys(view).sort()).toEqual(['cliente', 'hashtags', 'legenda', 'temImagem', 'titulo']);
    const json = JSON.stringify(view);
    for (const secret of ['cuid123', 'gemini', 'interna', 'EAAB', WS, '0.04', 'custo', 'provider', 'token', 'workspace']) expect(json).not.toContain(secret);
  });

  it('não devolve o hash, o estado nem as datas do link', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    const json = JSON.stringify(await lookup(deps, codigo));
    expect(json).not.toContain(hashCode(codigo));
    expect(json).not.toContain('expira');
  });

  it('o item apagado depois de criado o link responde o 404 genérico', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    source.items.delete(itemKey(WS, { taskId: 't1' }));
    expect((await catchError(() => lookup(deps, codigo))).status).toBe(404);
  });
});

describe('o 404 é idêntico para inexistente, cancelado, vencido e mal formado', () => {
  it('mesma mensagem e mesmo status nos quatro casos', async () => {
    const vencido = await createLink(deps, WS, { taskId: 't2', dias: 1 });
    const cancelado = await createLink(deps, WS, { taskId: 't1' });
    await cancelLink(deps, WS, { taskId: 't1' });
    advance(2 * DAY);

    const inexistente = 'B'.repeat(43);
    const errors = await Promise.all([inexistente, cancelado.codigo, vencido.codigo, 'curto', '', 'a'.repeat(44), '<script>'.padEnd(43, 'x')].map((c) => catchError(() => lookup(deps, c))));
    for (const err of errors) {
      expect(err.status).toBe(404);
      expect(err.message).toBe(errors[0].message);
    }
    expect(errors[0].message).toMatch(/não está disponível/);
  });

  it('o mesmo vale para a imagem e para responder', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1', dias: 1 });
    advance(2 * DAY);
    const bogus = 'C'.repeat(43);
    for (const c of [codigo, bogus]) {
      expect((await catchError(() => linkImage(deps, c))).message).toMatch(/não está disponível/);
      const err = await catchError(() => respond(deps, { codigo: c, decisao: 'aprovado' }));
      expect(err.status).toBe(404);
    }
  });

  it('o link vence exatamente na hora marcada', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1', dias: 1 });
    advance(DAY - 1);
    await expect(lookup(deps, codigo)).resolves.toBeDefined();
    advance(1);
    expect((await catchError(() => lookup(deps, codigo))).status).toBe(404);
  });

  it('não confunde com uma linha de outro hash: código errado de formato certo é 404', async () => {
    await createLink(deps, WS, { taskId: 't1' });
    expect((await catchError(() => openLink(deps, 'D'.repeat(43)))).status).toBe(404);
  });
});

describe('respond', () => {
  it('registra a aprovação e a resposta fica no link, sem tocar em mais nada', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    await expect(respond(deps, { codigo, decisao: 'aprovado', nome: 'Maria' })).resolves.toEqual({ decisao: 'aprovado' });
    const status = await linkStatus(deps, WS, { taskId: 't1' });
    expect(status).toMatchObject({ estado: 'aprovado', nomeCliente: 'Maria', comentario: null, respondidoEm: START.toISOString() });
  });

  it('só uma resposta por link: depois de responder, 410 em português (inclusive para ver e para a imagem)', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    await respond(deps, { codigo, decisao: 'ajustes', comentario: 'Troque a foto.' });
    for (const run of [() => respond(deps, { codigo, decisao: 'aprovado' }), () => lookup(deps, codigo), () => linkImage(deps, codigo)]) {
      const err = await catchError(run);
      expect(err).toBeInstanceOf(LinkAnsweredError);
      expect(err.status).toBe(410);
      expect(err.message).toMatch(/já foi respondido/);
      expect((err as LinkAnsweredError).decisao).toBe('ajustes');
    }
    // A primeira resposta não foi sobrescrita
    expect((await linkStatus(deps, WS, { taskId: 't1' }))?.comentario).toBe('Troque a foto.');
  });

  it('duas respostas ao mesmo tempo: só a primeira grava', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    const results = await Promise.allSettled([respond(deps, { codigo, decisao: 'aprovado' }), respond(deps, { codigo, decisao: 'ajustes', comentario: 'Mudar tudo.' })]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(repo.rows.filter((r) => r.respondidoEm !== null)).toHaveLength(1);
  });

  it('"Pedir ajustes" exige o comentário', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    for (const comentario of [undefined, '', '   ', 'ok'.slice(0, ADJUST_COMMENT_MIN - 1)]) {
      expect((await catchError(() => respond(deps, { codigo, decisao: 'ajustes', comentario }))).status).toBe(400);
    }
    // A tentativa recusada não gasta o link
    await expect(respond(deps, { codigo, decisao: 'ajustes', comentario: 'Trocar o título.' })).resolves.toBeDefined();
  });

  it('decisão que não é aprovado nem ajustes é recusada, e o link continua valendo', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    for (const decisao of ['recusado', 'publicar', '', undefined, 1, null, 'APROVADO']) {
      expect((await catchError(() => respond(deps, { codigo, decisao }))).status, String(decisao)).toBe(400);
    }
    await expect(lookup(deps, codigo)).resolves.toBeDefined();
  });

  it(`limita o comentário a ${COMMENT_MAX} caracteres e o nome a 120`, async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    const err = await catchError(() => respond(deps, { codigo, decisao: 'ajustes', comentario: 'a'.repeat(COMMENT_MAX + 1) }));
    expect(err.status).toBe(400);
    expect(err.message).toMatch(/1000/);
    expect((await catchError(() => respond(deps, { codigo, decisao: 'aprovado', nome: 'n'.repeat(121) }))).status).toBe(400);
    expect((await catchError(() => respond(deps, { codigo, decisao: 'aprovado', comentario: { $gt: '' } }))).status).toBe(400);
    expect((await catchError(() => respond(deps, { codigo, decisao: 'aprovado', nome: ['a'] }))).status).toBe(400);
    await expect(respond(deps, { codigo, decisao: 'ajustes', comentario: 'a'.repeat(COMMENT_MAX) })).resolves.toBeDefined();
  });

  it('guarda texto puro: sem HTML, sem controle, sem espaços repetidos', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    await respond(deps, {
      codigo,
      decisao: 'ajustes',
      nome: '<b>Maria</b>   Souza',
      comentario: 'Trocar <script>alert(1)</script> a foto\u0000‮   por outra.\r\n\r\n\r\n\r\nObrigada <img src=x onerror=alert(1)>'
    });
    const [row] = repo.rows;
    expect(row.nomeCliente).toBe('Maria Souza');
    expect(row.comentario).toBe('Trocar alert(1) a foto por outra.\n\nObrigada');
    expect(row.comentario).not.toMatch(/[<>\u0000‮]/);
  });

  it('a resposta do cliente nunca decide a tarefa: o repositório só conhece o link', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    await respond(deps, { codigo, decisao: 'aprovado' });
    // Só a linha do link mudou; o contrato do repositório não tem como aprovar, recusar ou publicar nada
    expect(Object.keys(repo).sort()).toEqual(['cancel', 'create', 'findByHash', 'listFor', 'listForTasks', 'respond', 'rows']);
  });
});

describe('plainText', () => {
  it('tira etiquetas, < e >, e normaliza o espaço', () => {
    expect(plainText(' <p>Olá</p>  mundo ')).toBe('Olá mundo');
    expect(plainText('5 < 7 > 3')).toBe('5 7 3');
    expect(plainText('a​b')).toBe('ab');
    expect(plainText('linha1\n\n\n\nlinha2')).toBe('linha1\n\nlinha2');
  });
});

describe('imagem', () => {
  it('serve a imagem do item enquanto o link vale', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    const image = await linkImage(deps, codigo);
    expect(image.type).toBe('image/png');
    expect(Array.from(image.bytes)).toEqual([137, 80, 78, 71]);
  });

  it('um item sem imagem, ou com tipo que não é PNG, JPEG ou WebP (como SVG), responde o 404 genérico', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't2' });
    expect((await catchError(() => linkImage(deps, codigo))).status).toBe(404);
    source.images.set(itemKey(WS, { taskId: 't2' }), { bytes: new Uint8Array([60]), type: 'image/svg+xml' });
    expect((await catchError(() => linkImage(deps, codigo))).status).toBe(404);
  });
});

describe('estado para o dono', () => {
  it('mostra a resposta e nunca o código nem o hash', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    await respond(deps, { codigo, decisao: 'ajustes', nome: 'Ana', comentario: 'Mais cor.' });
    const status = await linkStatus(deps, WS, { taskId: 't1' });
    expect(status).toMatchObject({ estado: 'ajustes', nomeCliente: 'Ana', comentario: 'Mais cor.' });
    const json = JSON.stringify(status);
    expect(json).not.toContain(codigo);
    expect(json).not.toContain(hashCode(codigo));
    expect(Object.keys(status!).sort()).toEqual(['comentario', 'criadoEm', 'estado', 'expiraEm', 'nomeCliente', 'respondidoEm']);
  });

  it('um link vencido sem resposta aparece como expirado; sem link, null', async () => {
    expect(await linkStatus(deps, WS, { taskId: 't1' })).toBeNull();
    await createLink(deps, WS, { taskId: 't1', dias: 1 });
    expect((await linkStatus(deps, WS, { taskId: 't1' }))?.estado).toBe('aguardando');
    advance(2 * DAY);
    expect((await linkStatus(deps, WS, { taskId: 't1' }))?.estado).toBe('expirado');
  });

  it('cancelar tira o link do ar na hora e conta quantos foram cancelados', async () => {
    const { codigo } = await createLink(deps, WS, { taskId: 't1' });
    expect(await cancelLink(deps, WS, { taskId: 't1' })).toBe(1);
    expect(await cancelLink(deps, WS, { taskId: 't1' })).toBe(0);
    expect((await catchError(() => lookup(deps, codigo))).status).toBe(404);
    expect((await linkStatus(deps, WS, { taskId: 't1' }))?.estado).toBe('cancelado');
  });

  it('não vaza entre empresas', async () => {
    await createLink(deps, WS, { taskId: 't1' });
    expect(await linkStatus(deps, 'ws-outra', { taskId: 't1' })).toBeNull();
    expect(await cancelLink(deps, 'ws-outra', { taskId: 't1' })).toBe(0);
    expect(await statusByTask(deps, 'ws-outra', ['t1'])).toEqual({});
  });

  it('statusByTask devolve o link mais relevante de cada tarefa', async () => {
    await createLink(deps, WS, { taskId: 't1' });
    advance(1000);
    const second = await createLink(deps, WS, { taskId: 't1' });
    await respond(deps, { codigo: second.codigo, decisao: 'aprovado' });
    await createLink(deps, WS, { taskId: 't2' });
    const map = await statusByTask(deps, WS, ['t1', 't2', 't3', 'id inválido!']);
    expect(Object.keys(map).sort()).toEqual(['t1', 't2']);
    expect(map.t1.estado).toBe('aprovado');
    expect(map.t2.estado).toBe('aguardando');
  });
});

describe('limite de tentativas', () => {
  const code = 'E'.repeat(43);

  it('bloqueia o IP depois de várias falhas, sem afetar outro IP', () => {
    const now = 0;
    const guard = createApprovalGuard(() => now);
    for (let i = 0; i < 15; i++) {
      guard.check('1.1.1.1', `c${i}`.padEnd(43, 'x'), 'ver');
      guard.failed('1.1.1.1');
    }
    expect(() => guard.check('1.1.1.1', code, 'ver')).toThrowError(/Muitas tentativas/);
    expect(() => guard.check('2.2.2.2', code, 'ver')).not.toThrow();
  });

  it('o IP volta depois da janela de 10 minutos', () => {
    let now = 0;
    const guard = createApprovalGuard(() => now);
    for (let i = 0; i < 15; i++) guard.failed('1.1.1.1');
    expect(() => guard.check('1.1.1.1', code, 'ver')).toThrow();
    now = 10 * 60 * 1000 + 1;
    expect(() => guard.check('1.1.1.1', code, 'ver')).not.toThrow();
  });

  it('o mesmo código tem limite próprio, mesmo vindo de IPs diferentes', () => {
    const guard = createApprovalGuard(() => 0);
    for (let i = 0; i < 60; i++) guard.check(`10.0.0.${i}`, code, 'ver');
    expect(() => guard.check('10.0.1.1', code, 'ver')).toThrowError(/Muitas tentativas/);
    expect(() => guard.check('10.0.1.1', 'F'.repeat(43), 'ver')).not.toThrow();
  });

  it('responder tem limite menor por código', () => {
    const guard = createApprovalGuard(() => 0);
    for (let i = 0; i < 8; i++) guard.check(`10.0.0.${i}`, code, 'resposta');
    const err = (() => {
      try {
        guard.check('10.0.9.9', code, 'resposta');
      } catch (e) {
        return e as ApiError;
      }
    })();
    expect(err?.status).toBe(429);
  });

  it('o IP vem do cabeçalho do proxy; sem ele, "desconhecido"', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }))).toBe('203.0.113.9');
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.4' }))).toBe('198.51.100.4');
    expect(clientIp(new Headers())).toBe('desconhecido');
    expect(clientIp(new Headers({ 'x-forwarded-for': 'x'.repeat(500) })).length).toBeLessThanOrEqual(64);
  });
});
