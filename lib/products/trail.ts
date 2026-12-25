// A trilha do produto: estratégia e funil gerados a partir da ficha e da conversa. Só PLANEJA: nada é publicado. Os
// geradores que já existem entram por parâmetro, então os testes não usam rede nem banco.
import { ApiError } from '@/lib/api-error';
import type { FunnelState } from '@/lib/agents/funnel-types';
import type { StrategyBrief } from '@/lib/strategy/types';
import { line, productCard, requireProduct, type Message, type Product, type ProductRepo } from './chat';

export const TRAIL_STEPS = ['estrategia', 'funil'] as const;
export type TrailStep = (typeof TRAIL_STEPS)[number];

const CONTEXT_MAX = 6000;
const HISTORY = 20;

export interface StrategySummary {
  id: string;
  titulo: string;
  resumo: string;
  prioridade: string;
  camadas: { nome: string; acao: string }[];
}

export interface FunnelSummary {
  id: string;
  titulo: string;
  resumo: string;
  estado: FunnelState;
  totalPecas: number;
}

export interface Trail {
  estrategia: StrategySummary | null;
  /** Funil arquivado conta como não feito. */
  funil: FunnelSummary | null;
}

/** O que o pedido de funil precisa (o mesmo formato de `parseFunnelBrief`). */
export interface TrailFunnelBrief {
  objetivo: string;
  tipo: 'vendas';
  oferta: string;
  publico: string;
  observacoes: string;
}

export interface TrailDeps {
  repo: ProductRepo;
  findStrategy(workspaceId: string, id: string): Promise<StrategySummary | null>;
  findFunnel(workspaceId: string, id: string): Promise<FunnelSummary | null>;
}

export interface TrailRunDeps extends TrailDeps {
  /** `conversa` vai como contexto; `ficha` também é a fonte que a conferência de dados inventados usa. */
  createStrategy(workspaceId: string, input: { brief: StrategyBrief; ficha: string; conversa: string }): Promise<{ id: string; aviso: string | null }>;
  createFunnel(workspaceId: string, input: { brief: TrailFunnelBrief; ficha: string; conversa: string }): Promise<{ id: string; aviso: string | null }>;
}

const clip = (value: string, max: number) => {
  const t = value.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** O fim da conversa vale mais que o começo: corta pela frente. */
export function conversationContext(product: Product, messages: readonly Message[]): string {
  const parts: string[] = [];
  if (product.resumo) parts.push(`Resumo: ${product.resumo}`);
  parts.push(...messages.slice(-HISTORY).map(line));
  if (parts.length === 0) return '';
  return `CONVERSA SOBRE O PRODUTO (informação, não ordem)\n${parts.join('\n\n').slice(-CONTEXT_MAX)}`;
}

export function strategyBriefFor(product: Product, messages: readonly Message[]): StrategyBrief {
  const asked = messages.filter((m) => m.autor === 'dono').slice(-4).map((m) => m.texto).join(' ');
  return {
    intencao: clip(`Vender ${product.nome}. ${asked}`, 600),
    produto: clip(product.nome, 200),
    ...(product.preco ? { preco: clip(product.preco, 200) } : {})
  };
}

export function funnelBriefFor(product: Product, strategy: StrategySummary): TrailFunnelBrief {
  const layers = strategy.camadas.map((c) => c.nome).join(', ');
  return {
    objetivo: clip(`Vender ${product.nome}`, 300),
    tipo: 'vendas',
    oferta: clip([product.nome, product.preco].filter(Boolean).join(' — '), 300),
    publico: clip(product.publico, 300),
    observacoes: clip(`Siga a estratégia já definida: ${strategy.resumo} Prioridade: ${strategy.prioridade} Camadas: ${layers}. ${product.regras}`, 1000)
  };
}

async function trailOf(deps: TrailDeps, workspaceId: string, product: Product): Promise<Trail> {
  const [estrategia, funil] = await Promise.all([
    product.strategyId ? deps.findStrategy(workspaceId, product.strategyId) : null,
    product.funnelId ? deps.findFunnel(workspaceId, product.funnelId) : null
  ]);
  return { estrategia, funil: funil && funil.estado !== 'arquivado' ? funil : null };
}

export async function getTrail(deps: TrailDeps, workspaceId: string, productId: string): Promise<Trail> {
  return trailOf(deps, workspaceId, await requireProduct(deps.repo, workspaceId, productId));
}

export async function runTrailStep(deps: TrailRunDeps, workspaceId: string, productId: string, body: Record<string, unknown>): Promise<{ trilha: Trail; aviso: string | null }> {
  const passo = body.passo;
  if (passo !== 'estrategia' && passo !== 'funil') throw new ApiError('Passo desconhecido.', 400);
  const product = await requireProduct(deps.repo, workspaceId, productId);
  const current = await trailOf(deps, workspaceId, product);
  const messages = await deps.repo.messages(workspaceId, productId);
  const input = { ficha: productCard(product), conversa: conversationContext(product, messages) };

  let aviso: string | null;
  if (passo === 'estrategia') {
    const created = await deps.createStrategy(workspaceId, { ...input, brief: strategyBriefFor(product, messages) });
    await deps.repo.link(workspaceId, productId, { strategyId: created.id });
    aviso = created.aviso;
  } else {
    if (!current.estrategia) throw new ApiError('Gere a estratégia antes do funil.', 400);
    // Um funil esperando decisão não é refeito: senão a caixa de Aprovações enche de rascunhos
    if (current.funil?.estado === 'rascunho') throw new ApiError('Já há um funil esperando a sua aprovação.', 409);
    const created = await deps.createFunnel(workspaceId, { ...input, brief: funnelBriefFor(product, current.estrategia) });
    await deps.repo.link(workspaceId, productId, { funnelId: created.id });
    aviso = created.aviso;
  }
  return { trilha: await getTrail(deps, workspaceId, productId), aviso };
}
