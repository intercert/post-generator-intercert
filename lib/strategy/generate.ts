// Monta a estratégia: pede o plano à IA (tarefa `estrategia-comercial`) e o confere; se a IA faltar, falhar ou vier
// inválida, vale o modelo padrão. SÓ PLANEJA: nada é enviado, anunciado ou publicado. A IA entra por parâmetro.
import { extractJsonObject, type ProviderId } from '@/lib/ai-clients';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { factsOfBusinessText } from '@/lib/business/text';
import { planDeterministic } from '@/lib/strategy/fallback';
import { buildStrategySystem, buildStrategyUser } from '@/lib/strategy/prompt';
import { STRATEGY_LIMITS, type StrategyBrief, type StrategyPlan, type StrategyView } from '@/lib/strategy/types';
import { validateAiPlan } from '@/lib/strategy/validate';

export const NOTICE_NO_AI = 'Nenhuma IA de texto está configurada; este é o plano padrão para o seu pedido.';
export const NOTICE_AI_ERROR = 'A IA não conseguiu montar a estratégia agora; este é o plano padrão para o seu pedido.';
export const NOTICE_AI_INVALID = 'A IA devolveu um plano que não passou na conferência; este é o plano padrão para o seu pedido.';

/** O que falta no pedido e faz diferença no plano (frases fixas, não dependem da IA). */
export function missingDataNotices(brief: StrategyBrief, plan: StrategyPlan, ficha = ''): string[] {
  const out: string[] = [];
  const known = factsOfBusinessText(ficha);
  if (!brief.preco && !/R\$\s*\d/.test(known)) out.push('Qual é o preço? Ele não foi informado, então não aparece nas mensagens.');
  if (!brief.desconto && /descont|promo|cupom/i.test(brief.intencao)) out.push('Qual é o desconto? Informe o valor e a condição antes de divulgar.');
  if (!brief.prazo) out.push('Há prazo para a oferta? Sem essa informação, o plano não usa urgência.');
  if (!brief.link && !known.includes('- Link do site:')) out.push('Qual é o link? Troque [link] pelo endereço certo antes de enviar as mensagens.');
  if (plan.camadas.some((c) => c.anuncio)) out.push('A verba do anúncio e os resultados são estimativas, não garantias.');
  return out;
}

export interface GenerateStrategyDeps {
  brief: StrategyBrief;
  brand: Brand;
  /** O bloco da memória do cliente; vazio ou ausente: o prompt não muda. */
  memoria?: string;
  /** `businessText` da Ficha do negócio: vai no prompt e vale como fonte na conferência. */
  ficha?: string;
  /** `completeText` (que já confere o teto de gasto) ou um simulado. Sem ele, vale o modelo. */
  complete?: (args: CompleteArgs) => Promise<CompleteResult>;
  provider: ProviderId | null;
  workspaceId?: string;
}

export interface GeneratedStrategy {
  plan: StrategyPlan;
  origem: StrategyView['origem'];
}

/** Nunca repassa a mensagem do provedor (pode citar a chave). Só uma recusa do app (`ApiError`, como o teto, 429) sobe. */
export async function generateStrategy(deps: GenerateStrategyDeps): Promise<GeneratedStrategy> {
  const { brief, brand } = deps;
  const finish = (plan: StrategyPlan, origem: GeneratedStrategy['origem'], notice?: string): GeneratedStrategy => {
    const avisos = [...new Set([...(notice ? [notice] : []), ...missingDataNotices(brief, plan, origem === 'ia' ? deps.ficha : ''), ...plan.avisos])].slice(0, STRATEGY_LIMITS.itens);
    return { plan: { ...plan, avisos }, origem };
  };
  const fallback = (notice: string) => finish(planDeterministic(brief), 'modelo', notice);
  if (!deps.complete || !deps.provider) return fallback(NOTICE_NO_AI);

  let answer: CompleteResult;
  try {
    answer = await deps.complete({
      task: 'estrategia-comercial',
      provider: deps.provider,
      system: buildStrategySystem(),
      user: buildStrategyUser(brief, brand, deps.memoria, deps.ficha),
      json: true,
      maxTokens: 8000,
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
  const plan = validateAiPlan(parsed, brief, brand, deps.ficha);
  return plan ? finish(plan, 'ia') : fallback(NOTICE_AI_INVALID);
}
