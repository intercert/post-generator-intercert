// Registro de cada chamada de IA (OKR-4: provedor, modelo e custo estimado por chamada). Hoje é só o gancho: a sessão de
// custo de IA (E04) troca o corpo de `recordAiUsage` para gravar no banco e calcular o custo. O formato do evento é o
// contrato: quem chama IA nunca grava direto, sempre passa por `completeText` (lib/ai/complete.ts).
import type { ProviderId } from '@/lib/ai-clients';

/** A tarefa que pediu a IA. Tarefa nova entra aqui, nunca como texto solto. */
export const AI_TASKS = ['texto-post', 'imagem-post', 'analise-marca', 'pauta-mensal', 'revisao-marca'] as const;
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
  /** Empresa dona da chamada, quando há (INV-3). */
  workspaceId?: string;
}

/** Grava o uso de uma chamada. Nunca lança: registrar custo não pode derrubar o trabalho. */
export async function recordAiUsage(event: AiUsageEvent): Promise<void> {
  void event;
}
