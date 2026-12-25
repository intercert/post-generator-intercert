// Repositório dos produtos em memória, para os testes (sem banco).
import type { Message, Product, ProductRepo } from './chat';

export function memoryRepo() {
  const products: (Product & { ws: string })[] = [];
  const messages: (Message & { ws: string; productId: string })[] = [];
  let n = 0;
  const find = async (ws: string, id: string) => products.find((p) => p.id === id && p.ws === ws) ?? null;
  const repo: ProductRepo = {
    list: async (ws) => products.filter((p) => p.ws === ws),
    find,
    async create(ws, data) {
      const p = { ...data, id: `p${++n}`, resumo: null, resumidas: 0, strategyId: null, funnelId: null, ws };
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
    },
    async link(ws, productId, data) {
      Object.assign((await find(ws, productId))!, data);
    }
  };
  return { repo, messages };
}
