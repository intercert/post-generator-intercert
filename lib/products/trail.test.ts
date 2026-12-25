import { describe, expect, it } from 'vitest';
import { createProduct } from './chat';
import { memoryRepo } from './memory-repo';
import { conversationContext, getTrail, runTrailStep, type ContentRow, type StoredFunnel, type StrategySummary, type TrailRunDeps } from './trail';

async function setup() {
  const { repo } = memoryRepo();
  const product = await createProduct(repo, 'a', { nome: 'e-CNPJ A1', tipo: 'produto', preco: 'R$ 210' });
  const strategies = new Map<string, StrategySummary>();
  const funnels = new Map<string, StoredFunnel>();
  const contents = new Map<string, ContentRow>();
  const videos = new Set<string>();
  const piece = (id: string, tipo: string) => ({ id, dia: 1, tipo, titulo: `Peça ${id}`, tema: 'tema', cta: 'chame' });
  const inputs: { conversa: string; ficha: string }[] = [];
  const deps: TrailRunDeps = {
    repo,
    findStrategy: async (_ws, id) => strategies.get(id) ?? null,
    findFunnel: async (_ws, id) => funnels.get(id) ?? null,
    async createStrategy(_ws, input) {
      inputs.push(input);
      strategies.set('s1', { id: 's1', titulo: 'Plano', resumo: 'vender', prioridade: 'base', camadas: [] });
      return { id: 's1', aviso: null };
    },
    async createFunnel() {
      funnels.set('f1', { id: 'f1', titulo: 'Funil', resumo: '', estado: 'rascunho', totalPecas: 3, pecas: [piece('r', 'reel'), piece('f', 'feed'), piece('i', 'isca')] });
      return { id: 'f1', aviso: null };
    },
    listContent: async () => [...contents.values()],
    videoExists: async (_ws, id) => videos.has(id),
    async createVideo() {
      videos.add('v1');
      return { id: 'v1', aviso: null };
    },
    createPhoto: async () => 'IMAGEM: mesa',
    async saveContent(_ws, _productId, row) {
      contents.set(row.pieceId, row);
    }
  };
  const run = (passo: string, ws = 'a', pecaId?: string) => runTrailStep(deps, ws, product.id, { passo, pecaId });
  const approved = async () => {
    await run('estrategia');
    await run('funil');
    funnels.get('f1')!.estado = 'aprovado';
  };
  return { deps, product, repo, funnels, videos, inputs, run, approved };
}

describe('trilha do produto', () => {
  it('gera a estratégia com a ficha e a conversa, e depois o funil', async () => {
    const t = await setup();
    await t.repo.addExchange('a', t.product.id, [
      { autor: 'dono', agente: 'estrategista', texto: 'foco em contadores' },
      { autor: 'agente', agente: 'estrategista', texto: 'combinado' }
    ]);
    expect((await t.run('estrategia')).trilha.estrategia?.id).toBe('s1');
    expect(t.inputs[0].conversa).toContain('foco em contadores');
    expect(t.inputs[0].ficha).toContain('R$ 210');
    expect((await t.run('funil')).trilha.funil?.estado).toBe('rascunho');
  });

  it('não gera funil sem estratégia, nem um segundo enquanto o primeiro espera aprovação', async () => {
    const t = await setup();
    await expect(t.run('funil')).rejects.toMatchObject({ status: 400 });
    await t.run('estrategia');
    await t.run('funil');
    await expect(t.run('funil')).rejects.toMatchObject({ status: 409 });
  });

  it('funil arquivado conta como não feito', async () => {
    const t = await setup();
    await t.run('estrategia');
    await t.run('funil');
    t.funnels.get('f1')!.estado = 'arquivado';
    expect((await getTrail(t.deps, 'a', t.product.id)).funil).toBeNull();
  });

  it('produto de outra empresa é 404 e passo desconhecido é 400', async () => {
    const t = await setup();
    await expect(t.run('estrategia', 'b')).rejects.toMatchObject({ status: 404 });
    await expect(getTrail(t.deps, 'b', t.product.id)).rejects.toMatchObject({ status: 404 });
    await expect(t.run('postagem')).rejects.toMatchObject({ status: 400 });
    expect(t.inputs).toHaveLength(0);
  });

  it('só escreve roteiro depois de o funil ser aprovado', async () => {
    const t = await setup();
    await t.run('estrategia');
    await t.run('funil');
    expect((await getTrail(t.deps, 'a', t.product.id)).conteudo).toBeNull();
    await expect(t.run('conteudo', 'a', 'r')).rejects.toMatchObject({ status: 400 });
  });

  it('reel vira roteiro de vídeo, post vira roteiro de foto e peça de apoio fica de fora', async () => {
    const t = await setup();
    await t.approved();
    await t.run('conteudo', 'a', 'r');
    const { trilha } = await t.run('conteudo', 'a', 'f');
    expect(trilha.conteudo?.map((p) => [p.id, p.roteiro?.tipo, p.roteiro?.videoId ?? p.roteiro?.texto])).toEqual([
      ['r', 'video', 'v1'],
      ['f', 'foto', 'IMAGEM: mesa']
    ]);
    await expect(t.run('conteudo', 'a', 'i')).rejects.toMatchObject({ status: 404 });
    t.videos.clear();
    expect((await getTrail(t.deps, 'a', t.product.id)).conteudo?.[0].roteiro).toBeNull();
  });

  it('sem conversa não manda contexto', async () => {
    const t = await setup();
    expect(conversationContext(t.product, [])).toBe('');
  });
});
