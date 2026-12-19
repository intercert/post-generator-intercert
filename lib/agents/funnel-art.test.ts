import { describe, expect, it } from 'vitest';
import { getPieceWork, matchPosts, parsePieceIds, pieceSituation, type FunnelArtRepo, type PieceRef } from '@/lib/agents/funnel-art';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import { sendFunnelPieces } from '@/lib/agents/funnel-send';
import type { FunnelPieceInput } from '@/lib/agents/funnel-types';
import { toTaskView } from '@/lib/agents/order-repo';
import { memoryRepo } from '@/lib/agents/order-test-repo';

const WS = 'ws-1';

const piece = (dia: number, tema: string, extra: Partial<FunnelPieceInput> = {}): FunnelPieceInput => ({ etapa: 'atracao', tipo: 'feed', titulo: tema, tema, cta: 'Fale conosco', dia, ...extra });

/** Um funil aprovado com três peças (duas no mesmo dia e tipo) enviadas num pedido só, pelo envio de verdade. */
async function setup() {
  const funnels = memoryFunnelRepo();
  const orders = memoryRepo();
  const funnel = await funnels.create(WS, {
    titulo: 'Funil',
    briefing: { objetivo: 'Captar', tipo: 'leads', oferta: 'Certificado', duracaoDias: 30, ritmo: 'normal' },
    resumo: '',
    etapas: [],
    pecas: [piece(1, 'Primeira'), piece(1, 'Segunda'), piece(3, 'Terceira', { tipo: 'reel' })]
  });
  await funnels.updateMeta(WS, funnel.id, { estado: 'aprovado' });
  await sendFunnelPieces({ funnels, orders }, WS, funnel.id);

  const refs = async (ws: string): Promise<PieceRef[]> =>
    ((await funnels.find(ws, funnel.id))?.pecas ?? []).map((p) => ({ id: p.id, funilId: funnel.id, tipo: p.tipo, ordem: p.ordem, titulo: p.titulo, tema: p.tema, dia: p.dia, requestId: p.requestId }));
  const repo: FunnelArtRepo = {
    findPieces: async (ws, ids) => (await refs(ws)).filter((p) => ids.includes(p.id)),
    piecesOfRequests: async (ws, ids) => (await refs(ws)).filter((p) => p.requestId && ids.includes(p.requestId)),
    tasksOfRequests: async (ws, ids) => orders.tasks.filter((t) => t.workspaceId === ws && t.requestId && ids.includes(t.requestId)).map((t) => ({ view: toTaskView(t), input: t.input }))
  };
  return { repo, orders, ids: funnel.pecas.map((p) => p.id), funnelId: funnel.id };
}

describe('o andamento das peças do funil', () => {
  it('liga cada peça ao próprio post e ao parecer dele, mesmo pedindo uma só', async () => {
    const { repo, orders, ids, funnelId } = await setup();
    const posts = orders.tasks.filter((t) => t.kind === 'post');
    orders.tasks.filter((t) => t.kind === 'revisao')[1].output = { postTaskId: posts[1].id, review: { veredito: 'ajustar', parecer: 'Falta a chamada.', pontos: [] } };

    const [second] = await getPieceWork(repo, WS, [ids[1]]);
    expect(second.funilId).toBe(funnelId);
    expect(second.post?.id).toBe(posts[1].id);
    expect(second.revisao).toEqual({ veredito: 'ajustar', parecer: 'Falta a chamada.' });

    const all = await getPieceWork(repo, WS, ids);
    expect(all.map((w) => w.post?.id)).toEqual(posts.map((t) => t.id));
    expect(all[0].revisao).toBeNull();
  });

  it('não devolve nada de outra empresa', async () => {
    const { repo, ids } = await setup();
    expect(await getPieceWork(repo, 'ws-2', ids)).toEqual([]);
  });

  it('com peças de outro pedido no meio, casa pelos dados e não pela posição', () => {
    const ref: PieceRef = { id: 'b', funilId: 'f', tipo: 'feed', ordem: 1, titulo: 'B', tema: 'Segunda', dia: 2, requestId: 'r' };
    const post = (id: string, ordem: number, tema: string, dia: number) => ({ id, input: { ordem, tema, formato: 'feed', prazo: `dia ${dia} do funil` } });
    expect(matchPosts([ref], [post('p1', 0, 'Primeira', 1), post('p2', 2, 'Segunda', 2)]).get('b')?.id).toBe('p2');
    expect(matchPosts([ref], [post('p1', 0, 'Primeira', 1), post('p3', 2, 'Outra', 9)]).has('b')).toBe(false);
  });

  it('confere os ids da rota', () => {
    expect(parsePieceIds('a,b,a')).toEqual(['a', 'b']);
    expect(() => parsePieceIds(null)).toThrow(/Informe as peças/);
    expect(() => parsePieceIds('../x')).toThrow(/Informe as peças/);
    expect(() => parsePieceIds(Array.from({ length: 49 }, (_, i) => `p${i}`).join(','))).toThrow(/no máximo 48/);
  });

  it('diz a situação da peça', async () => {
    const { repo, orders, ids } = await setup();
    expect(pieceSituation(false, null).text).toBe('Ainda não enviada');
    expect(pieceSituation(true, null).text).toBe('Enviada à agência');
    orders.tasks.find((t) => t.kind === 'post')!.estado = 'aguardando_aprovacao';
    const [work] = await getPieceWork(repo, WS, [ids[0]]);
    expect(pieceSituation(true, work).text).toBe('Texto aguardando você');
  });
});
