import { describe, expect, it } from 'vitest';
import { CHAT_AGENTS } from './agents';
import { askAgent, createProduct, HISTORY_WINDOW, QUESTION_MAX, removeProduct, SUMMARY_BATCH, updateProduct, type Ask, type Message, type Product, type ProductRepo } from './chat';

function memoryRepo() {
  const products: (Product & { ws: string })[] = [];
  const messages: (Message & { ws: string; productId: string })[] = [];
  let n = 0;
  const find = async (ws: string, id: string) => products.find((p) => p.id === id && p.ws === ws) ?? null;
  const repo: ProductRepo = {
    list: async (ws) => products.filter((p) => p.ws === ws),
    find,
    async create(ws, data) {
      const p = { ...data, id: `p${++n}`, resumo: null, resumidas: 0, ws };
      products.push(p);
      return p;
    },
    async update(ws, id, data) {
      const p = await find(ws, id);
      return p ? Object.assign(p, data) : null;
    },
    async remove(ws, id) {
      const i = products.findIndex((p) => p.id === id && p.ws === ws);
      if (i >= 0) products.splice(i, 1);
      return i >= 0;
    },
    messages: async (ws, productId) => messages.filter((m) => m.ws === ws && m.productId === productId),
    async addExchange(ws, productId, pair) {
      const saved = pair.map((m) => ({ ...m, id: `m${++n}`, createdAt: new Date(n).toISOString(), ws, productId }));
      messages.push(...saved);
      return saved;
    },
    async saveSummary(ws, productId, resumo, resumidas) {
      Object.assign((await find(ws, productId))!, { resumo, resumidas });
    }
  };
  return { repo, messages };
}

const BODY = { nome: 'e-CNPJ A1', tipo: 'produto', preco: 'R$ 210' };

async function setup(answer: Ask = async () => 'resposta') {
  const store = memoryRepo();
  const calls: { system: string; user: string }[] = [];
  const ask: Ask = async (system, user) => {
    calls.push({ system, user });
    return answer(system, user);
  };
  const product = await createProduct(store.repo, 'a', BODY);
  const send = (texto: string, agente = 'geral', id = product.id, ws = 'a') => askAgent({ repo: store.repo, ask, memory: 'MEMÓRIA DO CLIENTE' }, ws, id, { agente, texto });
  return { ...store, calls, product, send };
}

describe('conversa do produto', () => {
  it('R1: grava pergunta e resposta com o agente e passa o histórico ao próximo', async () => {
    const t = await setup();
    const saved = await t.send('como vender?', 'estrategista');
    expect(saved.map((m) => [m.autor, m.agente])).toEqual([['dono', 'estrategista'], ['agente', 'estrategista']]);
    await t.send('e os números?', 'analista');
    expect(t.calls[1].user).toContain('Dono: como vender?');
    expect(t.calls[1].user).toContain('Estrategista: resposta');
    expect(t.calls[1].user).toContain('R$ 210');
    expect(t.calls[1].user).toContain('MEMÓRIA DO CLIENTE');
  });

  it('cada produto tem o seu próprio contexto', async () => {
    const t = await setup();
    const other = await createProduct(t.repo, 'a', { nome: 'Outro', tipo: 'servico' });
    await t.send('segredo do primeiro');
    await t.send('oi', 'geral', other.id);
    expect(t.calls[1].user).not.toContain('segredo do primeiro');
  });

  it('R2: se a IA falhar, nada é gravado', async () => {
    const t = await setup(async () => {
      throw new Error('fora do ar');
    });
    await expect(t.send('oi')).rejects.toThrow('fora do ar');
    expect(t.messages).toHaveLength(0);
  });

  it('R3: produto de outra empresa é 404 em tudo', async () => {
    const t = await setup();
    await expect(t.send('oi', 'geral', t.product.id, 'b')).rejects.toMatchObject({ status: 404 });
    await expect(updateProduct(t.repo, 'b', t.product.id, BODY)).rejects.toMatchObject({ status: 404 });
    await expect(removeProduct(t.repo, 'b', t.product.id)).rejects.toMatchObject({ status: 404 });
    expect(t.calls).toHaveLength(0);
  });

  it('R4: entrada inválida é 400', async () => {
    const t = await setup();
    await expect(createProduct(t.repo, 'a', { nome: ' ', tipo: 'produto' })).rejects.toMatchObject({ status: 400 });
    await expect(t.send('oi', 'hacker')).rejects.toMatchObject({ status: 400 });
    await expect(t.send('   ')).rejects.toMatchObject({ status: 400 });
    await expect(t.send('x'.repeat(QUESTION_MAX + 1))).rejects.toMatchObject({ status: 400 });
  });

  it('R5: conversa longa vira resumo, sem apagar o histórico', async () => {
    const t = await setup(async (system) => (system.startsWith('Resuma') ? 'decidimos X' : 'resposta'));
    const turns = (HISTORY_WINDOW + SUMMARY_BATCH) / 2 + 1;
    for (let i = 0; i < turns; i++) await t.send(`pergunta ${i}`);
    expect(t.calls.at(-1)!.user).toContain('decidimos X');
    expect(t.calls.at(-1)!.user).not.toContain('pergunta 0\n');
    expect(t.messages).toHaveLength(turns * 2);
  });

  it('R5: o que ainda não foi resumido continua indo para a IA', async () => {
    const t = await setup();
    const turns = HISTORY_WINDOW / 2 + 3;
    for (let i = 0; i < turns; i++) await t.send(`pergunta ${i}`);
    expect(t.calls.at(-1)!.user).toContain('pergunta 0\n');
  });

  it('R5: se o resumo falhar, responde mesmo assim', async () => {
    const t = await setup(async (system) => {
      if (system.startsWith('Resuma')) throw new Error('sem resumo');
      return 'resposta';
    });
    const turns = (HISTORY_WINDOW + SUMMARY_BATCH) / 2 + 1;
    for (let i = 0; i < turns; i++) await t.send(`pergunta ${i}`);
    expect(t.messages).toHaveLength(turns * 2);
  });

  it('tem o modo Geral e os cinco agentes', () => {
    expect(CHAT_AGENTS.map((a) => a.id)).toEqual(['geral', 'estrategista', 'analista', 'meta-ads', 'copywriter', 'rastreamento']);
  });
});
