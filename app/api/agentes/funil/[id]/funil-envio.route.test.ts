// Testes das rotas de envio do funil (/enviar e /pecas/[pecaId]/texto) com o banco e a IA simulados: sem rede, sem banco
// e sem chave de verdade. O Prisma simulado só sabe achar a empresa: qualquer outro uso lançaria erro e quebraria o teste.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import type { MemoryRepo } from '@/lib/agents/order-test-repo';

const SECRET = 'sk-chave-secreta-de-teste-' + 'z'.repeat(20);
const TEXT = 'Mensagem 1 — assim que a pessoa pedir\nOlá! Posso te ajudar a escolher o certificado digital ideal?\n\nMensagem 2 — um dia depois\nPassando para lembrar da consulta gratuita.';

const h = vi.hoisted(() => ({
  state: {
    funnels: null as unknown as FunnelRepo,
    orders: null as unknown as MemoryRepo,
    asked: [] as Array<Record<string, unknown>>,
    hasAi: true,
    fail: false,
    budget: null as null | { message: string; status: number },
    answer: ''
  }
}));

vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ workspace: { upsert: async () => ({ id: 'ws-1' }) } }) }));
vi.mock('@/lib/agents/funnel-send-server', async () => {
  const { ApiError } = await import('@/lib/api-error');
  return {
    hasTextAi: () => h.state.hasAi,
    sendDeps: async () => ({ funnels: h.state.funnels, orders: h.state.orders }),
    copyDeps: async (provider: string) => ({
      funnels: h.state.funnels,
      provider,
      loadBrand: async () => null,
      loadMemory: async () => '',
      assertBudget: async () => {
        if (h.state.budget) throw new ApiError(h.state.budget.message, h.state.budget.status);
      },
      complete: async (args: Record<string, unknown>) => {
        h.state.asked.push(args);
        if (h.state.fail) throw new Error(`falhou com a chave ${SECRET}`);
        return { text: h.state.answer, provider: args.provider, model: 'modelo-teste' };
      }
    })
  };
});

import { POST as enviar } from '@/app/api/agentes/funil/[id]/enviar/route';
import { POST as escrever } from '@/app/api/agentes/funil/[id]/pecas/[pecaId]/texto/route';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import type { FunnelView } from '@/lib/agents/funnel-types';
import { memoryRepo } from '@/lib/agents/order-test-repo';

const WS = 'ws-1';
const post = (body?: unknown): Request => new Request('http://localhost/x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const ctxPiece = (id: string, pecaId: string) => ({ params: Promise.resolve({ id, pecaId }) });

/** As rotas lentas vêm com espaços de keep-alive antes do JSON. */
const read = async (res: Response) => JSON.parse(await res.text()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function seedFunnel(estado: 'rascunho' | 'aprovado' | 'arquivado' = 'aprovado', workspaceId = WS): Promise<FunnelView> {
  const created = await h.state.funnels.create(workspaceId, { titulo: SAMPLE_FUNNEL.titulo, briefing: SAMPLE_FUNNEL.briefing, resumo: SAMPLE_FUNNEL.resumo, etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas.map((p) => ({ etapa: p.etapa, tipo: p.tipo, titulo: p.titulo, tema: p.tema, cta: p.cta, dia: p.dia })) });
  return (await h.state.funnels.updateMeta(workspaceId, created.id, { estado })) as FunnelView;
}

beforeEach(() => {
  h.state.funnels = memoryFunnelRepo();
  h.state.orders = memoryRepo();
  h.state.asked.length = 0;
  h.state.hasAi = true;
  h.state.fail = false;
  h.state.budget = null;
  h.state.answer = TEXT;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('POST /api/agentes/funil/[id]/enviar', () => {
  it('cria um pedido planejado com as peças do Instagram e devolve o resumo; nada roda', async () => {
    const f = await seedFunnel();
    const res = await enviar(post(), ctx(f.id));
    const body = await read(res);
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ enviadas: 3, jaEnviadas: 0, ignoradas: 0 });
    expect(typeof body.requestId).toBe('string');
    expect(h.state.orders.requests).toHaveLength(1);
    expect(h.state.orders.requests[0]).toMatchObject({ titulo: `Funil: ${SAMPLE_FUNNEL.titulo}`, estado: 'planejado' });
    expect(h.state.orders.tasks.map((t) => [t.kind, t.estado])).toEqual([['post', 'pendente'], ['revisao', 'pendente'], ['post', 'pendente'], ['revisao', 'pendente'], ['post', 'pendente'], ['revisao', 'pendente']]);
    expect(h.state.asked).toHaveLength(0);
    expect(JSON.stringify(body)).not.toContain(SECRET);
  });

  it('aceita etapa e peças no corpo', async () => {
    const f = await seedFunnel();
    const byEtapa = await read(await enviar(post({ etapa: 'atracao' }), ctx(f.id)));
    expect(byEtapa.enviadas).toBe(1);
    const piece = f.pecas.find((p) => p.tipo === 'carrossel')!;
    const byId = await read(await enviar(post({ pecaIds: [piece.id] }), ctx(f.id)));
    expect(byId.enviadas).toBe(1);
    expect(h.state.orders.requests).toHaveLength(2);
  });

  it('funil em rascunho é 422 com a mensagem da caixa de Aprovações', async () => {
    const f = await seedFunnel('rascunho');
    const res = await enviar(post(), ctx(f.id));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: 'Aprove o funil na caixa de Aprovações antes de enviar as peças.' });
    expect(h.state.orders.requests).toHaveLength(0);
  });

  it('arquivado é 409; peça de outro funil é 404; corpo ruim é 400', async () => {
    const archived = await seedFunnel('arquivado');
    expect((await enviar(post(), ctx(archived.id))).status).toBe(409);
    const f = await seedFunnel();
    const wrongPiece = await enviar(post({ pecaIds: ['peca-que-nao-e-daqui'] }), ctx(f.id));
    expect(wrongPiece.status).toBe(404);
    expect((await enviar(post({ etapa: 'fim' }), ctx(f.id))).status).toBe(400);
    expect((await enviar(post('isto não é json'), ctx(f.id))).status).toBe(400);
    expect((await enviar(post({ pecaIds: ['a'], etapa: 'atracao' }), ctx(f.id))).status).toBe(400);
    expect(h.state.orders.requests).toHaveLength(0);
  });

  it('funil de outra empresa e id fora do formato são 404 (INV-3)', async () => {
    const other = await seedFunnel('aprovado', 'ws-2');
    expect((await enviar(post(), ctx(other.id))).status).toBe(404);
    expect((await enviar(post(), ctx('a/b'))).status).toBe(404);
    expect(h.state.orders.requests).toHaveLength(0);
    expect((await h.state.funnels.find('ws-2', other.id))?.pecas.every((p) => p.requestId === null)).toBe(true);
  });

  it('reenvio não duplica: o segundo envio sem peças novas é 409', async () => {
    const f = await seedFunnel();
    await enviar(post(), ctx(f.id));
    const again = await enviar(post(), ctx(f.id));
    expect(again.status).toBe(409);
    expect((await again.json()).error).toContain('3 peças já foram enviadas');
    expect(h.state.orders.requests).toHaveLength(1);
  });
});

describe('POST /api/agentes/funil/[id]/pecas/[pecaId]/texto', () => {
  it('escreve o texto da peça de apoio com a tarefa funil-marketing e devolve { peca }', async () => {
    const f = await seedFunnel();
    const mensagem = f.pecas.find((p) => p.tipo === 'mensagem')!;
    const body = await read(await escrever(post(), ctxPiece(f.id, mensagem.id)));
    expect(body.peca).toMatchObject({ id: mensagem.id, tipo: 'mensagem', texto: TEXT });
    expect(h.state.asked).toHaveLength(1);
    expect(h.state.asked[0]).toMatchObject({ task: 'funil-marketing', workspaceId: 'ws-1', provider: 'claude' });
    expect((await h.state.funnels.find(WS, f.id))?.pecas.find((p) => p.id === mensagem.id)?.texto).toBe(TEXT);
  });

  it('o corpo escolhe o provedor; provedor inválido é erro no corpo', async () => {
    const f = await seedFunnel();
    const id = f.pecas.find((p) => p.tipo === 'mensagem')!.id;
    await read(await escrever(post({ provider: 'gemini' }), ctxPiece(f.id, id)));
    expect(h.state.asked[0].provider).toBe('gemini');
    const bad = await read(await escrever(post({ provider: 'deepseek' }), ctxPiece(f.id, id)));
    expect(bad.error).toBe('Modelo de IA inválido.');
  });

  it('peça do Instagram é 422 e a IA não é chamada', async () => {
    const f = await seedFunnel();
    const reel = f.pecas.find((p) => p.tipo === 'reel')!;
    const body = await read(await escrever(post(), ctxPiece(f.id, reel.id)));
    expect(body.error).toBe('Este tipo de peça vira post pelo pedido à agência.');
    expect(h.state.asked).toHaveLength(0);
  });

  it('peça ou funil que não existe e funil de outra empresa dão erro no corpo, sem chamar a IA', async () => {
    const f = await seedFunnel();
    const other = await seedFunnel('aprovado', 'ws-2');
    expect((await read(await escrever(post(), ctxPiece(f.id, 'nao-existe')))).error).toBe('Peça não encontrada neste funil.');
    expect((await read(await escrever(post(), ctxPiece(other.id, other.pecas[2].id)))).error).toBe('Funil não encontrado.');
    expect((await read(await escrever(post(), ctxPiece(f.id, other.pecas[2].id)))).error).toBe('Peça não encontrada neste funil.');
    expect(h.state.asked).toHaveLength(0);
  });

  it('IA que falha vira nota segura, sem chave nem mensagem do provedor, e nada é gravado', async () => {
    const f = await seedFunnel();
    const id = f.pecas.find((p) => p.tipo === 'mensagem')!.id;
    h.state.fail = true;
    const res = await escrever(post(), ctxPiece(f.id, id));
    const text = await res.text();
    expect(text).not.toContain(SECRET);
    expect(JSON.parse(text).error).toBe('Não consegui escrever o texto agora. Tente de novo em instantes.');
    expect((await h.state.funnels.find(WS, f.id))?.pecas.every((p) => p.texto === null)).toBe(true);
  });

  it('texto inválido duas vezes vira erro e não grava; a segunda tentativa pode salvar', async () => {
    const f = await seedFunnel();
    const id = f.pecas.find((p) => p.tipo === 'mensagem')!.id;
    h.state.answer = 'curto';
    expect((await read(await escrever(post(), ctxPiece(f.id, id)))).error).toMatch(/não deu para aproveitar/);
    expect(h.state.asked).toHaveLength(2);
  });

  it('o teto diário de gasto recusa antes da IA (429 na mensagem do teto)', async () => {
    const f = await seedFunnel();
    const id = f.pecas.find((p) => p.tipo === 'mensagem')!.id;
    h.state.budget = { message: 'O teto diário de gasto com IA foi alcançado.', status: 429 };
    expect((await read(await escrever(post(), ctxPiece(f.id, id)))).error).toBe('O teto diário de gasto com IA foi alcançado.');
    expect(h.state.asked).toHaveLength(0);
  });

  it('sem IA de texto configurada: 503 no corpo', async () => {
    const f = await seedFunnel();
    h.state.hasAi = false;
    expect((await read(await escrever(post(), ctxPiece(f.id, f.pecas[2].id)))).error).toMatch(/Nenhuma IA de texto/);
  });
});
