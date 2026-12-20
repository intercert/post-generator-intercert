// Monta o plano: pede à IA (tarefa `plano-trafego`) e confere; se a IA faltar, falhar ou vier inválida, vale o modelo
// padrão. SÓ PLANEJA: nada é anunciado.
import { extractJsonObject, type ProviderId } from '@/lib/ai-clients';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { inventsData, inventsDiscount, sourcesOf, type Sources } from '@/lib/strategy/guard';
import { oneLine } from '@/lib/strategy/text';
import { reais } from './calc';
import { buildTrafficSystem, buildTrafficUser } from './prompt';
import { TRAFFIC_LIMITS, type TrafficBrief, type TrafficPlan, type TrafficResult } from './types';

export const NOTICE_NO_AI = 'Nenhuma IA de texto está configurada; este é o plano padrão para o seu pedido.';
export const NOTICE_AI_ERROR = 'A IA não conseguiu montar o plano agora; este é o plano padrão para o seu pedido.';
export const NOTICE_AI_INVALID = 'A IA devolveu um plano que não passou na conferência; este é o plano padrão para o seu pedido.';
export const NOTICE_ESTIMATE = 'A verba e os resultados são estimativas, não garantias. O app não anuncia nada.';

export function planDeterministic(brief: TrafficBrief): TrafficPlan {
  const { anunciar, regiao, preco } = brief;
  return {
    objetivo: 'Conversas (engajamento com mensagens): quem tem interesse fala direto com a empresa, e dá para contar os contatos.',
    publicos: [
      { nome: 'Perto de você', descricao: `Pessoas em ${regiao}, público amplo, deixando a Meta encontrar quem responde.` },
      { nome: 'Quem já conhece', descricao: 'Quem interagiu com o Instagram ou o Facebook da empresa nos últimos meses.' }
    ],
    anuncios: [
      { titulo: anunciar.slice(0, 80), texto: `${anunciar}. Atendemos em ${regiao}. Fale com a gente.`, chamada: 'Enviar mensagem', arte: 'Foto real do produto ou serviço em uso, com o nome em destaque.' },
      { titulo: `Precisa de ajuda para escolher?`, texto: `${anunciar}: tire suas dúvidas antes de decidir. Chame no direct ou no WhatsApp.`, chamada: 'Enviar mensagem', arte: 'Uma pessoa da equipe atendendo, olhando para a câmera.' },
      { titulo: 'Preço claro', texto: `${anunciar} por ${reais(preco)}. Chame e saiba como funciona.`, chamada: 'Saiba mais', arte: 'Fundo na cor da marca, o preço grande e o produto ao lado.' }
    ],
    divisao: [
      { item: 'Público "Perto de você"', percentual: 70, motivo: 'É onde há mais gente nova.' },
      { item: 'Público "Quem já conhece"', percentual: 30, motivo: 'Público menor, que já tem interesse.' }
    ],
    acompanhar: ['Custo por clique', 'Custo por conversa iniciada', 'Quantas conversas viraram venda'],
    passos: [
      'Abra o Gerenciador de Anúncios da Meta e clique em "Criar".',
      'Escolha o objetivo de engajamento, com conversas por mensagem.',
      `No conjunto de anúncios, defina a verba diária e a localização: ${regiao}.`,
      'Crie os três anúncios no mesmo conjunto, cada um com sua arte e seu texto.',
      'Revise a forma de pagamento e publique você mesmo.',
      'Depois de alguns dias, troque as suposições da calculadora pelos números reais e pause o anúncio mais fraco.'
    ],
    avisos: []
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
class Invalid extends Error {}
const no = (): never => {
  throw new Invalid();
};

/** Confere o JSON da IA; qualquer coisa fora do contrato (ou dado inventado) devolve nulo. */
export function validateTrafficPlan(raw: unknown, brief: TrafficBrief, brand: Brand, ficha = ''): TrafficPlan | null {
  const sources: Sources = sourcesOf({ intencao: brief.anunciar, preco: String(brief.preco).replace('.', ','), verba: String(brief.verba).replace('.', ','), canais: brief.regiao }, brand, ficha);
  /** `publicText`: vai ao público, então não pode citar valor fora das fontes nem desconto. */
  const field = (v: unknown, publicText = false): string => {
    if (typeof v !== 'string') return no();
    const t = oneLine(v);
    if (!t || t.length > TRAFFIC_LIMITS.texto) return no();
    if (inventsData(t, sources, { budget: !publicText }) || (publicText && inventsDiscount(t, sources))) return no();
    return t;
  };
  const list = <T>(v: unknown, item: (x: unknown) => T, min = 1): T[] => {
    if (!Array.isArray(v) || v.length < min || v.length > TRAFFIC_LIMITS.itens) return no();
    return v.map(item);
  };
  const obj = (v: unknown): Record<string, unknown> => (isObj(v) ? v : no());

  try {
    const r = obj(raw);
    const plan: TrafficPlan = {
      objetivo: field(r.objetivo),
      publicos: list(r.publicos, (v) => {
        const p = obj(v);
        return { nome: field(p.nome), descricao: field(p.descricao) };
      }),
      anuncios: list(r.anuncios, (v) => {
        const a = obj(v);
        return { titulo: field(a.titulo, true), texto: field(a.texto, true), chamada: field(a.chamada, true), arte: field(a.arte, true) };
      }),
      divisao: list(r.divisao, (v) => {
        const d = obj(v);
        const percentual = typeof d.percentual === 'number' && d.percentual > 0 && d.percentual <= 100 ? d.percentual : no();
        return { item: field(d.item), percentual, motivo: field(d.motivo) };
      }),
      acompanhar: list(r.acompanhar, (v) => field(v)),
      passos: list(r.passos, (v) => field(v)),
      avisos: list(r.avisos ?? [], (v) => field(v), 0)
    };
    const total = plan.divisao.reduce((sum, d) => sum + d.percentual, 0);
    return plan.anuncios.length === TRAFFIC_LIMITS.anuncios && Math.abs(total - 100) <= 1 ? plan : null;
  } catch (error) {
    if (error instanceof Invalid) return null;
    throw error;
  }
}

export interface GenerateTrafficDeps {
  brief: TrafficBrief;
  brand: Brand;
  memoria?: string;
  /** `businessText` da Ficha do negócio: vai no prompt e vale como fonte na conferência. */
  ficha?: string;
  complete?: (args: CompleteArgs) => Promise<CompleteResult>;
  provider: ProviderId | null;
  workspaceId?: string;
}

/** Nunca repassa a mensagem do provedor. Só uma recusa do app (`ApiError`, como o teto, 429) sobe. */
export async function generateTrafficPlan(deps: GenerateTrafficDeps): Promise<TrafficResult> {
  const { brief, brand } = deps;
  const finish = (plano: TrafficPlan, origem: TrafficResult['origem'], notice?: string): TrafficResult => ({
    plano: { ...plano, avisos: [...new Set([...(notice ? [notice] : []), NOTICE_ESTIMATE, ...plano.avisos])] },
    origem
  });
  const fallback = (notice: string) => finish(planDeterministic(brief), 'modelo', notice);
  if (!deps.complete || !deps.provider) return fallback(NOTICE_NO_AI);

  let answer: CompleteResult;
  try {
    answer = await deps.complete({
      task: 'plano-trafego',
      provider: deps.provider,
      system: buildTrafficSystem(),
      user: buildTrafficUser(brief, brand, deps.memoria, deps.ficha),
      json: true,
      maxTokens: 6000,
      workspaceId: deps.workspaceId
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return fallback(NOTICE_AI_ERROR);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = extractJsonObject(answer.text);
  } catch {
    return fallback(NOTICE_AI_INVALID);
  }
  const plan = validateTrafficPlan(parsed, brief, brand, deps.ficha);
  return plan ? finish(plan, 'ia') : fallback(NOTICE_AI_INVALID);
}
