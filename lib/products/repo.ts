// O repositório dos produtos sobre o Prisma (servidor). Toda consulta e toda gravação levam `workspaceId`.
import { getPrisma } from '@/lib/prisma';
import { isChatAgentId } from './agents';
import type { Message, NewMessage, Product, ProductRepo } from './chat';

interface ProductRow {
  id: string;
  nome: string;
  tipo: string;
  descricao: string;
  preco: string;
  publico: string;
  regras: string;
  resumo: string | null;
  resumidas: number;
  strategyId: string | null;
  funnelId: string | null;
}

interface MessageRow {
  id: string;
  autor: string;
  agente: string;
  texto: string;
  createdAt: Date;
}

const productOf = ({ id, nome, tipo, descricao, preco, publico, regras, resumo, resumidas, strategyId, funnelId }: ProductRow): Product => ({
  id,
  nome,
  tipo: tipo === 'servico' ? 'servico' : 'produto',
  descricao,
  preco,
  publico,
  regras,
  resumo,
  resumidas,
  strategyId,
  funnelId
});

const messageOf = (row: MessageRow): Message => ({
  id: row.id,
  autor: row.autor === 'agente' ? 'agente' : 'dono',
  agente: isChatAgentId(row.agente) ? row.agente : 'geral',
  texto: row.texto,
  createdAt: row.createdAt.toISOString()
});

export function prismaProductRepo(): ProductRepo {
  const prisma = getPrisma();
  const find = async (workspaceId: string, id: string) => {
    const row = await prisma.product.findFirst({ where: { id, workspaceId } });
    return row ? productOf(row) : null;
  };
  return {
    async list(workspaceId) {
      return (await prisma.product.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] })).map(productOf);
    },
    find,
    async create(workspaceId, data) {
      return productOf(await prisma.product.create({ data: { workspaceId, ...data } }));
    },
    async update(workspaceId, id, data) {
      const { count } = await prisma.product.updateMany({ where: { id, workspaceId }, data });
      return count === 0 ? null : find(workspaceId, id);
    },
    async remove(workspaceId, id) {
      return (await prisma.product.deleteMany({ where: { id, workspaceId } })).count > 0;
    },
    async messages(workspaceId, productId) {
      return (await prisma.productMessage.findMany({ where: { workspaceId, productId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })).map(messageOf);
    },
    async addExchange(workspaceId, productId, pair) {
      // Um milissegundo entre as duas garante a ordem pergunta → resposta
      const now = Date.now();
      const create = (m: NewMessage, at: number) => prisma.productMessage.create({ data: { workspaceId, productId, ...m, createdAt: new Date(at) } });
      return (await prisma.$transaction([create(pair[0], now), create(pair[1], now + 1)])).map(messageOf);
    },
    async saveSummary(workspaceId, productId, resumo, resumidas) {
      await prisma.product.updateMany({ where: { id: productId, workspaceId }, data: { resumo, resumidas } });
    },
    async link(workspaceId, productId, data) {
      await prisma.product.updateMany({ where: { id: productId, workspaceId }, data });
    }
  };
}
