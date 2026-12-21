// Mede e registra uma chamada de IA que já existe, sem mudar o que ela devolve. Quem chama passa a tarefa, o provedor
// e o modelo; os tokens saem da resposta quando o provedor os informa. Falha na chamada é registrada e o erro segue adiante.
import type { ProviderId } from '@/lib/ai-clients';
import { recordAiUsage, type AiTask, type AiUsageEvent } from '@/lib/ai/usage';

export interface TokenCount {
  inputTokens: number | null;
  outputTokens: number | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Tokens de uma resposta do OpenAI (chat.completions). */
export function openaiTokens(res: unknown): TokenCount {
  const usage = (res as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } } | null)?.usage;
  return { inputTokens: num(usage?.prompt_tokens), outputTokens: num(usage?.completion_tokens) };
}

/** Tokens de uma resposta do Gemini (usageMetadata). O "pensamento" é cobrado como saída, então entra na soma. */
export function geminiTokens(res: unknown): TokenCount {
  const usage = (res as { usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown; thoughtsTokenCount?: unknown } } | null)?.usageMetadata;
  const candidates = num(usage?.candidatesTokenCount);
  return { inputTokens: num(usage?.promptTokenCount), outputTokens: candidates === null ? null : candidates + (num(usage?.thoughtsTokenCount) ?? 0) };
}

/** Tokens de uma resposta do Claude (messages). */
export function claudeTokens(res: unknown): TokenCount {
  const usage = (res as { usage?: { input_tokens?: unknown; output_tokens?: unknown } } | null)?.usage;
  return { inputTokens: num(usage?.input_tokens), outputTokens: num(usage?.output_tokens) };
}

export interface TrackMeta {
  task: AiTask;
  provider: ProviderId;
  model: string;
  /** Chamada que gera imagem: quantas (o custo vem do preço por imagem). */
  images?: number;
  workspaceId?: string;
}

export interface TrackDeps {
  record?: (event: AiUsageEvent) => Promise<void>;
  now?: () => number;
}

/** Executa `call` e registra uma linha de uso (ok ou falha). A resposta e o erro de `call` passam intactos. */
export async function tracked<T>(meta: TrackMeta, call: () => Promise<T>, tokensOf: (res: T) => TokenCount = () => ({ inputTokens: null, outputTokens: null }), deps: TrackDeps = {}): Promise<T> {
  const record = deps.record ?? recordAiUsage;
  const now = deps.now ?? Date.now;
  const started = now();
  let result: T;
  try {
    result = await call();
  } catch (error) {
    await record({ ...meta, inputTokens: null, outputTokens: null, ms: now() - started, ok: false }).catch(() => undefined);
    throw error;
  }
  let tokens: TokenCount = { inputTokens: null, outputTokens: null };
  try {
    tokens = tokensOf(result);
  } catch {
    // resposta em formato inesperado: o uso entra sem tokens
  }
  await record({ ...meta, ...tokens, ms: now() - started, ok: true }).catch(() => undefined);
  return result;
}
