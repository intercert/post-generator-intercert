// Registro de cada chamada de IA (OKR-4: provedor, modelo e custo estimado por chamada). Grava uma linha de `AiUsage`
// com o custo estimado por `lib/ai/pricing.ts`. O formato do evento é o contrato: quem chama IA nunca grava direto,
// passa por `completeText` (lib/ai/complete.ts) ou por `tracked` (lib/ai/track.ts). Nunca guarda prompt, resposta nem chave.
import type { ProviderId } from '@/lib/ai-clients';
import { estimateCostUsd, estimateImageCostUsd, estimateSearchCostUsd, toMicroUsd } from '@/lib/ai/pricing';

/** A tarefa que pediu a IA. Tarefa nova entra aqui, nunca como texto solto. */
export const AI_TASKS = ['texto-post', 'imagem-post', 'analise-marca', 'pauta-mensal', 'revisao-marca', 'plano-pedido', 'analise-resultados', 'funil-marketing', 'estrategia-comercial', 'roteiro-video', 'pesquisa-mercado', 'plano-trafego', 'conversa-produto', 'retorno-lead', 'resposta-social', 'plano-anuncios'] as const;
export type AiTask = (typeof AI_TASKS)[number];

export interface AiUsageEvent {
  task: AiTask;
  provider: ProviderId;
  model: string;
  /** Tokens que a IA informou; nulo quando ela não informou. */
  inputTokens: number | null;
  outputTokens: number | null;
  /** Duração da chamada em milissegundos. */
  ms: number;
  ok: boolean;
  /** Empresa dona da chamada, quando há (INV-3). Sem ela, vale a empresa atual. */
  workspaceId?: string;
  /** Quantas imagens a chamada gerou; o custo vem da tabela de preço por imagem, não dos tokens. */
  images?: number;
  /** Quantas buscas na web a chamada fez; cada uma tem preço próprio, além dos tokens. */
  searches?: number;
}

const whole = (n: number | null): number | null => (n === null || !Number.isFinite(n) ? null : Math.max(0, Math.round(n)));

/** Custo estimado do evento em micro-dólares; nulo quando não dá para estimar (chamada que falhou, modelo ou tokens sem dado). */
export function eventCostMicroUsd(event: AiUsageEvent): number | null {
  if (!event.ok) return null;
  const usd = event.images ? estimateImageCostUsd(event.provider, event.model, event.images) : estimateCostUsd(event.model, event.inputTokens, event.outputTokens);
  const search = event.searches ? estimateSearchCostUsd(event.provider, event.searches) : 0;
  return toMicroUsd(usd === null && !search ? null : (usd ?? 0) + search);
}

/** Grava o uso de uma chamada. Nunca lança: registrar custo não pode derrubar o trabalho. */
export async function recordAiUsage(event: AiUsageEvent): Promise<void> {
  try {
    // Import dinâmico: quem só calcula (testes, `completeText` com registro injetado) não carrega o banco
    const workspaceId = event.workspaceId ?? (await (await import('@/lib/db')).currentWorkspaceId());
    const { getPrisma } = await import('@/lib/prisma');
    await getPrisma().aiUsage.create({
      data: {
        workspaceId,
        task: event.task,
        provider: event.provider,
        model: event.model.slice(0, 80),
        inputTokens: whole(event.inputTokens),
        outputTokens: whole(event.outputTokens),
        costMicroUsd: eventCostMicroUsd(event),
        ms: Math.max(0, Math.round(event.ms)),
        ok: event.ok
      }
    });
  } catch (error) {
    // Só o nome do erro: a mensagem do banco ou do driver pode carregar endereço e usuário
    console.warn('Não foi possível registrar o uso de IA:', error instanceof Error ? error.name : 'erro desconhecido');
  }
}
