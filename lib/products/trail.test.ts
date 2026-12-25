import { describe, expect, it } from 'vitest';
import { createProduct } from './chat';
import { memoryRepo } from './memory-repo';
import { conversationContext, getTrail, runTrailStep, type FunnelSummary, type StrategySummary, type TrailRunDeps } from './trail';

async function setup() {
  const { repo } = memoryRepo();
  const product = await createProduct(repo, 'a', { nome: 'e-CNPJ A1', tipo: 'produto', preco: 'R$ 210' });
  const strategies = new Map<string, StrategySummary>();
  const funnels = new Map<string, FunnelSummary>();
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
      funnels.set('f1', { id: 'f1', titulo: 'Funil', resumo: '', estado: 'rascunho', totalPecas: 8 });
      return { id: 'f1', aviso: null };
    }
  };
  const run = (passo: string, ws = 'a') => runTrailStep(deps, ws, product.id, { passo });
  return { deps, product, repo, funnels, inputs, run };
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

  it('sem conversa não manda contexto', async () => {
    const t = await setup();
    expect(conversationContext(t.product, [])).toBe('');
  });
});
