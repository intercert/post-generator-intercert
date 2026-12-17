// Testes do envio das peças do funil à agência, com os repositórios em memória: sem banco, rede nem chave de API.
import { describe, expect, it } from 'vitest';
import { memoryFunnelRepo, type FunnelRepo } from '@/lib/agents/funnel-repo';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import { buildFunnelTasks, funnelBriefing, parseFunnelId, parsePieceId, parseSendBody, pieceAngle, selectPieces, sendFunnelPieces } from '@/lib/agents/funnel-send';
import { MAX_SEND_PIECES, type FunnelPieceInput, type FunnelView, type PieceKind } from '@/lib/agents/funnel-types';
import type { PostTaskInput, ReviewTaskInput } from '@/lib/agents/order-types';
import { memoryRepo } from '@/lib/agents/order-test-repo';

const WS = 'ws-1';
const OTHER = 'ws-2';

const piece = (over: Partial<FunnelPieceInput> & { tipo: PieceKind }): FunnelPieceInput => ({ etapa: 'atracao', titulo: 'Título', tema: 'Tema da peça', cta: 'Chame no direct', dia: 1, ...over });

const BASE_PIECES: FunnelPieceInput[] = [
  piece({ tipo: 'reel', etapa: 'atracao', titulo: 'Reel de abertura', tema: 'O que é certificado digital', cta: 'Siga para ver mais', dia: 2 }),
  piece({ tipo: 'isca', etapa: 'interesse', titulo: 'Guia do certificado', tema: 'Guia em PDF', cta: 'Baixe o guia', dia: 10 }),
  piece({ tipo: 'carrossel', etapa: 'interesse', titulo: 'Dúvidas', tema: 'Dúvidas comuns', cta: 'Salve este post', dia: 12 }),
  piece({ tipo: 'mensagem', etapa: 'decisao', titulo: 'Convite', tema: 'Convite para a consulta', cta: 'Responda para agendar', dia: 22 }),
  piece({ tipo: 'feed', etapa: 'decisao', titulo: 'Oferta', tema: 'Consulta gratuita', cta: 'Clique no link da bio', dia: 23 }),
  piece({ tipo: 'story', etapa: 'relacionamento', titulo: 'Renovação', tema: 'Hora de renovar', cta: '', dia: 29 })
];

async function seed(opts: { estado?: 'rascunho' | 'aprovado' | 'arquivado'; pecas?: FunnelPieceInput[]; workspaceId?: string } = {}) {
  const funnels = memoryFunnelRepo();
  const orders = memoryRepo();
  const ws = opts.workspaceId ?? WS;
  const created = await funnels.create(ws, { titulo: 'Funil de contatos', briefing: SAMPLE_FUNNEL.briefing, resumo: SAMPLE_FUNNEL.resumo, etapas: SAMPLE_FUNNEL.etapas, pecas: opts.pecas ?? BASE_PIECES });
  await funnels.updateMeta(ws, created.id, { estado: opts.estado ?? 'aprovado' });
  return { funnels, orders, id: created.id, deps: { funnels, orders } };
}

const view = async (funnels: FunnelRepo, id: string, ws = WS) => (await funnels.find(ws, id)) as FunnelView;

describe('parseSendBody', () => {
  it('corpo vazio vale "tudo"', () => {
    expect(parseSendBody(undefined)).toEqual({});
    expect(parseSendBody({})).toEqual({});
  });

  it('lê peças e etapa, tira repetidas e recusa o que é inválido ou ambíguo', () => {
    expect(parseSendBody({ pecaIds: ['a', 'b', 'a'] })).toEqual({ pecaIds: ['a', 'b'] });
    expect(parseSendBody({ etapa: 'decisao' })).toEqual({ etapa: 'decisao' });
    expect(() => parseSendBody({ pecaIds: [] })).toThrow(/ao menos uma peça/);
    expect(() => parseSendBody({ pecaIds: [1] })).toThrow(/Lista de peças inválida/);
    expect(() => parseSendBody({ pecaIds: ['../x'] })).toThrow(/Lista de peças inválida/);
    expect(() => parseSendBody({ etapa: 'fim' })).toThrow(/Etapa inválida/);
    expect(() => parseSendBody({ pecaIds: ['a'], etapa: 'atracao' })).toThrow(/não as duas/);
    expect(() => parseSendBody([])).toThrow(/inválido/);
    expect(() => parseSendBody({ pecaIds: Array.from({ length: 30 }, (_, i) => `p${i}`) })).toThrow(/no máximo 24/);
  });

  it('ids da URL só aceitam o formato seguro', () => {
    expect(parseFunnelId('fun_1')).toBe('fun_1');
    expect(() => parseFunnelId('a/b')).toThrow(/Funil não encontrado/);
    expect(() => parsePieceId('')).toThrow(/Peça não encontrada/);
  });
});

describe('selectPieces', () => {
  it('sem escolha: todas as peças do Instagram, na ordem do funil, sem as de apoio', async () => {
    const { funnels, id } = await seed();
    const s = selectPieces(await view(funnels, id), {});
    expect(s.enviar.map((p) => p.tipo)).toEqual(['reel', 'carrossel', 'feed', 'story']);
    expect(s).toMatchObject({ jaEnviadas: 0, ignoradas: 0, restantes: 0 });
  });

  it('por etapa: só as do Instagram daquela etapa; a de apoio conta como ignorada', async () => {
    const { funnels, id } = await seed();
    const s = selectPieces(await view(funnels, id), { etapa: 'interesse' });
    expect(s.enviar.map((p) => p.tipo)).toEqual(['carrossel']);
    expect(s.ignoradas).toBe(1);
  });

  it('por ids: só as pedidas; peça de apoio é ignorada; id que não é do funil é 404', async () => {
    const { funnels, id } = await seed();
    const v = await view(funnels, id);
    const ids = (kinds: string[]) => v.pecas.filter((p) => kinds.includes(p.tipo)).map((p) => p.id);
    const s = selectPieces(v, { pecaIds: ids(['feed', 'isca']) });
    expect(s.enviar.map((p) => p.tipo)).toEqual(['feed']);
    expect(s.ignoradas).toBe(1);
    expect(() => selectPieces(v, { pecaIds: ['peca-de-outro-funil'] })).toThrow(/Peça não encontrada neste funil/);
  });

  it('peça que já tem pedido não entra de novo e é contada', async () => {
    const { funnels, id } = await seed();
    const v = await view(funnels, id);
    await funnels.markSent(WS, id, [v.pecas[0].id], 'pedido-antigo');
    const s = selectPieces(await view(funnels, id), {});
    expect(s.enviar.map((p) => p.tipo)).toEqual(['carrossel', 'feed', 'story']);
    expect(s.jaEnviadas).toBe(1);
  });

  it(`respeita o limite de ${MAX_SEND_PIECES} peças por envio e conta as que ficaram`, async () => {
    const many = Array.from({ length: 16 }, (_, i) => piece({ tipo: 'feed', tema: `Tema ${i}`, dia: i + 1 }));
    const { funnels, id } = await seed({ pecas: many });
    const s = selectPieces(await view(funnels, id), {});
    expect(s.enviar).toHaveLength(MAX_SEND_PIECES);
    expect(s.enviar[0].tema).toBe('Tema 0');
    expect(s.restantes).toBe(4);
  });
});

describe('montagem do pedido', () => {
  it('o briefing leva objetivo, público, oferta e observações, e o título do pedido é "Funil: <título>"', async () => {
    const { funnels, id } = await seed();
    const v = { ...(await view(funnels, id)), briefing: { ...SAMPLE_FUNNEL.briefing, observacoes: 'Não citar preço.' } };
    const b = funnelBriefing(v);
    expect(b).toMatchObject({ objetivo: SAMPLE_FUNNEL.briefing.objetivo, tema: 'Funil: Funil de contatos', publico: SAMPLE_FUNNEL.briefing.publico, prazo: 'Funil de 30 dias' });
    expect(b.observacoes).toContain('Oferta do funil: Consulta gratuita sobre o certificado ideal.');
    expect(b.observacoes).toContain('Não citar preço.');
  });

  it('o ângulo traz a etapa, o que ela busca e a chamada para agir', async () => {
    const { funnels, id } = await seed();
    const v = await view(funnels, id);
    expect(pieceAngle(v, v.pecas[0])).toBe('Etapa Atração: Ser descoberto por quem ainda não conhece a empresa · CTA: Siga para ver mais');
    const semCta = v.pecas.find((p) => p.tipo === 'story')!;
    expect(pieceAngle(v, semCta)).toBe('Etapa Relacionamento: Manter perto quem já fechou');
  });

  it('cada peça vira um post do Redator seguido da revisão, na ordem, com formato e prazo da peça', async () => {
    const { funnels, id } = await seed();
    const v = await view(funnels, id);
    const picked = selectPieces(v, {}).enviar;
    const tasks = buildFunnelTasks(v, funnelBriefing(v), picked);
    expect(tasks.map((t) => [t.agent, t.kind])).toEqual([
      ['redator', 'post'], ['revisor-de-marca', 'revisao'],
      ['redator', 'post'], ['revisor-de-marca', 'revisao'],
      ['redator', 'post'], ['revisor-de-marca', 'revisao'],
      ['redator', 'post'], ['revisor-de-marca', 'revisao']
    ]);
    const posts = tasks.filter((t) => t.kind === 'post').map((t) => t.input as PostTaskInput);
    expect(posts.map((p) => p.formato)).toEqual(['reel', 'carrossel', 'feed', 'story']);
    expect(posts.map((p) => p.prazo)).toEqual(['dia 2 do funil', 'dia 12 do funil', 'dia 23 do funil', 'dia 29 do funil']);
    expect(posts.map((p) => [p.posicao, p.total])).toEqual([[1, 4], [2, 4], [3, 4], [4, 4]]);
    expect(posts[0]).toMatchObject({ tema: 'O que é certificado digital', objetivo: SAMPLE_FUNNEL.briefing.objetivo, publico: SAMPLE_FUNNEL.briefing.publico });
    expect(posts[0].angulo).toContain('CTA: Siga para ver mais');
    // Cada revisão aponta para o post que vem logo antes
    const reviews = tasks.filter((t) => t.kind === 'revisao').map((t) => t.input as ReviewTaskInput);
    expect(reviews.map((r) => r.postRef)).toEqual([0, 2, 4, 6]);
    expect(tasks[0].titulo).toContain('Post 1 de 4 (atração)');
  });

  it('peça de apoio nunca entra nas tarefas', async () => {
    const { funnels, id } = await seed();
    const v = await view(funnels, id);
    expect(() => buildFunnelTasks(v, funnelBriefing(v), [v.pecas.find((p) => p.tipo === 'isca')!])).toThrow(/vira post pelo pedido/);
  });
});

describe('sendFunnelPieces', () => {
  it('cria UM pedido planejado, sem executar nada, e grava o id do pedido nas peças', async () => {
    const { funnels, orders, id, deps } = await seed();
    const r = await sendFunnelPieces(deps, WS, id);
    expect(r).toMatchObject({ enviadas: 4, jaEnviadas: 0, ignoradas: 0, restantes: 0 });
    expect(orders.requests).toHaveLength(1);
    expect(orders.requests[0]).toMatchObject({ id: r.requestId, titulo: 'Funil: Funil de contatos', estado: 'planejado', workspaceId: WS });
    expect(orders.tasks).toHaveLength(8);
    expect(orders.tasks.every((t) => t.estado === 'pendente' && t.output === null)).toBe(true);
    // A revisão aponta para o id real do post gravado
    expect(orders.tasks[1].input).toMatchObject({ postTaskId: orders.tasks[0].id });
    const v = await view(funnels, id);
    expect(v.pecas.filter((p) => p.requestId === r.requestId).map((p) => p.tipo)).toEqual(['reel', 'carrossel', 'feed', 'story']);
    expect(v.pecas.filter((p) => p.requestId === null).map((p) => p.tipo)).toEqual(['isca', 'mensagem']);
  });

  it('só o funil aprovado envia', async () => {
    const draft = await seed({ estado: 'rascunho' });
    await expect(sendFunnelPieces(draft.deps, WS, draft.id)).rejects.toMatchObject({ status: 422, message: 'Aprove o funil na caixa de Aprovações antes de enviar as peças.' });
    expect(draft.orders.requests).toHaveLength(0);
    const archived = await seed({ estado: 'arquivado' });
    await expect(sendFunnelPieces(archived.deps, WS, archived.id)).rejects.toMatchObject({ status: 409, message: expect.stringContaining('arquivado') });
    expect(archived.orders.requests).toHaveLength(0);
  });

  it('funil que não existe, ou é de outra empresa, é 404 e não cria nada (INV-3)', async () => {
    const { id, deps, orders } = await seed({ workspaceId: OTHER });
    await expect(sendFunnelPieces(deps, WS, id)).rejects.toMatchObject({ status: 404 });
    await expect(sendFunnelPieces(deps, WS, 'nao-existe')).rejects.toMatchObject({ status: 404 });
    expect(orders.requests).toHaveLength(0);
  });

  it('peça de outro funil (ou de outra empresa) é 404 e não grava pedido', async () => {
    const a = await seed();
    // Os dois funis moram no mesmo repositório; o segundo é de outra empresa
    const other = await a.funnels.create(OTHER, { titulo: 'Funil alheio', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: [], pecas: BASE_PIECES });
    const sibling = await a.funnels.create(WS, { titulo: 'Outro funil meu', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: [], pecas: BASE_PIECES });
    for (const foreign of [other.pecas[0].id, sibling.pecas[0].id]) {
      await expect(sendFunnelPieces(a.deps, WS, a.id, { pecaIds: [foreign] })).rejects.toMatchObject({ status: 404, message: 'Peça não encontrada neste funil.' });
    }
    await expect(sendFunnelPieces(a.deps, WS, a.id, { pecaIds: ['x'] })).rejects.toMatchObject({ status: 404, message: 'Peça não encontrada neste funil.' });
    expect(a.orders.requests).toHaveLength(0);
    expect((await view(a.funnels, other.id, OTHER)).pecas.every((p) => p.requestId === null)).toBe(true);
  });

  it('reenvio não duplica: avisa quantas já tinham ido e manda só as novas', async () => {
    const { funnels, orders, id, deps } = await seed();
    const v = await view(funnels, id);
    const first = await sendFunnelPieces(deps, WS, id, { pecaIds: [v.pecas[0].id] });
    expect(first.enviadas).toBe(1);
    const second = await sendFunnelPieces(deps, WS, id);
    expect(second).toMatchObject({ enviadas: 3, jaEnviadas: 1 });
    expect(second.requestId).not.toBe(first.requestId);
    expect(second.avisos.join(' ')).toContain('1 peça já tinha ido antes');
    expect(orders.requests).toHaveLength(2);
    const sent = (await view(funnels, id)).pecas.filter((p) => p.requestId);
    expect(sent).toHaveLength(4);
    expect(new Set(sent.map((p) => p.id)).size).toBe(4);
  });

  it('mandar de novo só o que já foi é 409 e não cria pedido vazio', async () => {
    const { orders, id, deps } = await seed();
    await sendFunnelPieces(deps, WS, id);
    await expect(sendFunnelPieces(deps, WS, id)).rejects.toMatchObject({ status: 409, message: expect.stringContaining('4 peças já foram enviadas') });
    expect(orders.requests).toHaveLength(1);
  });

  it('escolher só peças de apoio é 422 e não cria pedido', async () => {
    const { funnels, orders, id, deps } = await seed();
    const isca = (await view(funnels, id)).pecas.find((p) => p.tipo === 'isca')!;
    await expect(sendFunnelPieces(deps, WS, id, { pecaIds: [isca.id] })).rejects.toMatchObject({ status: 422, message: expect.stringContaining('Não há peça do Instagram') });
    expect(orders.requests).toHaveLength(0);
  });

  it('por etapa, manda só as peças dela e avisa da de apoio', async () => {
    const { funnels, orders, id, deps } = await seed();
    const r = await sendFunnelPieces(deps, WS, id, { etapa: 'interesse' });
    expect(r).toMatchObject({ enviadas: 1, ignoradas: 1 });
    expect(r.avisos.join(' ')).toContain('não vira pedido');
    expect(orders.tasks).toHaveLength(2);
    expect((await view(funnels, id)).pecas.filter((p) => p.requestId).map((p) => p.tipo)).toEqual(['carrossel']);
  });

  it('mais que o limite: manda o limite e avisa o que ficou', async () => {
    const many = Array.from({ length: 14 }, (_, i) => piece({ tipo: 'feed', tema: `Tema ${i}`, dia: i + 1 }));
    const { orders, id, deps } = await seed({ pecas: many });
    const r = await sendFunnelPieces(deps, WS, id);
    expect(r).toMatchObject({ enviadas: MAX_SEND_PIECES, restantes: 2 });
    expect(r.avisos.join(' ')).toContain('2 peças ficaram para o próximo envio');
    expect(orders.tasks).toHaveLength(MAX_SEND_PIECES * 2);
    const again = await sendFunnelPieces(deps, WS, id);
    expect(again).toMatchObject({ enviadas: 2, jaEnviadas: MAX_SEND_PIECES });
  });

  it('se outro envio pegou as peças primeiro, cancela o pedido novo e não duplica', async () => {
    const { funnels, orders, id, deps } = await seed();
    const racing = { ...funnels, markSent: async () => 0 };
    await expect(sendFunnelPieces({ funnels: racing, orders }, WS, id)).rejects.toMatchObject({ status: 409 });
    expect(orders.requests).toHaveLength(1);
    expect(orders.requests[0].estado).toBe('cancelado');
    expect(deps.funnels).toBe(funnels);
  });

  it('o pedido fica na empresa do funil (INV-3)', async () => {
    const { orders, id, deps } = await seed({ workspaceId: OTHER });
    await sendFunnelPieces(deps, OTHER, id);
    expect(orders.requests.every((r) => r.workspaceId === OTHER)).toBe(true);
    expect(orders.tasks.every((t) => t.workspaceId === OTHER)).toBe(true);
  });
});
