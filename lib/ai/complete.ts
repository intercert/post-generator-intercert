// A única porta para pedir texto a uma IA fora de `lib/generate/`: escolhe o provedor (com queda para o próximo
// configurado), trata erros temporários e registra o uso pela tarefa nomeada. Os agentes (estrategista, revisor de marca
// etc.) usam isto. Sem Next e sem banco: os provedores e o registro entram por parâmetro, então os testes não usam rede.
import { anthropic, gemini, IS_CONFIGURED, openai, PROVIDER_IDS, tryModels, withRetry, type ProviderId } from '@/lib/ai-clients';
import { assertWithinDailyBudget } from '@/lib/ai/budget-guard';
import { recordAiUsage, type AiTask, type AiUsageEvent } from '@/lib/ai/usage';

export interface CompleteArgs {
  task: AiTask;
  /** O provedor preferido; se faltar a chave ou ele falhar, cai para o próximo configurado. */
  provider: ProviderId;
  system: string;
  user: string;
  /** Pede a resposta como JSON (o texto vem bruto; quem chama valida). */
  json?: boolean;
  maxTokens?: number;
  workspaceId?: string;
}

export interface CompleteResult {
  text: string;
  provider: ProviderId;
  model: string;
}

interface RawAnswer {
  text: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export type Runner = (args: CompleteArgs) => Promise<RawAnswer>;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const GEMINI_DEFAULT = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
// O roteiro de vídeo precisa criar história e ritmo: usa um modelo mais forte que o resto, com o lite só de reserva
const GEMINI_BY_TASK: Partial<Record<AiTask, string[]>> = { 'roteiro-video': ['gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'] };

export const RUNNERS: Record<ProviderId, Runner> = {
  async openai({ system, user, json }) {
    if (!openai) throw new Error('Chave da OpenAI não configurada.');
    const client = openai;
    const model = 'gpt-4o-mini';
    const res = await withRetry(() =>
      client.chat.completions.create({
        model,
        ...(json ? { response_format: { type: 'json_object' as const } } : {}),
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      })
    );
    return { text: res.choices[0]?.message?.content ?? '', model, inputTokens: num(res.usage?.prompt_tokens), outputTokens: num(res.usage?.completion_tokens) };
  },
  async gemini({ task, system, user, json }) {
    if (!gemini) throw new Error('Chave do Gemini não configurada.');
    const client = gemini;
    const models = GEMINI_BY_TASK[task] ?? GEMINI_DEFAULT;
    let used = models[0];
    const res = await tryModels(models, (model) => {
      used = model;
      return client.models.generateContent({ model, contents: user, config: { systemInstruction: system, ...(json ? { responseMimeType: 'application/json' } : {}) } });
    });
    return { text: res.text ?? '', model: used, inputTokens: num(res.usageMetadata?.promptTokenCount), outputTokens: num(res.usageMetadata?.candidatesTokenCount) };
  },
  async claude({ system, user, maxTokens }) {
    if (!anthropic) throw new Error('Chave do Claude não configurada.');
    const client = anthropic;
    const model = 'claude-sonnet-5-5';
    const res = await withRetry(() => client.messages.create({ model, max_tokens: maxTokens ?? 1500, system, messages: [{ role: 'user', content: user }] }));
    const block = res.content.find((b) => b.type === 'text');
    if (!block || block.type !== 'text') throw new Error('Resposta do Claude sem texto.');
    return { text: block.text, model, inputTokens: num(res.usage?.input_tokens), outputTokens: num(res.usage?.output_tokens) };
  }
};

export interface CompleteDeps {
  runners?: Record<ProviderId, Runner>;
  configured?: Record<ProviderId, boolean>;
  record?: (event: AiUsageEvent) => Promise<void>;
  now?: () => number;
  /** Roda antes de qualquer chamada e pode recusar (lança). Padrão: os tetos de gasto, diário e mensal (lib/ai/budget-guard.ts, erro 429). */
  beforeCall?: (args: CompleteArgs) => Promise<void>;
}

/** Pede texto à IA da tarefa. Tenta o provedor pedido e, se ele faltar ou falhar, os outros configurados, nesta ordem. */
export async function completeText(args: CompleteArgs, deps: CompleteDeps = {}): Promise<CompleteResult> {
  const runners = deps.runners ?? RUNNERS;
  const configured = deps.configured ?? IS_CONFIGURED;
  const record = deps.record ?? recordAiUsage;
  const now = deps.now ?? Date.now;

  const order = [args.provider, ...PROVIDER_IDS.filter((p) => p !== args.provider)].filter((p) => configured[p]);
  if (order.length === 0) throw new Error('Nenhuma IA de texto está configurada.');
  await (deps.beforeCall ?? ((a: CompleteArgs) => assertWithinDailyBudget(a.workspaceId)))(args);

  let lastError: unknown;
  for (const provider of order) {
    const started = now();
    try {
      const answer = await runners[provider](args);
      await record({ task: args.task, provider, model: answer.model, inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, ms: now() - started, ok: true, workspaceId: args.workspaceId }).catch(() => undefined);
      return { text: answer.text, provider, model: answer.model };
    } catch (error) {
      lastError = error;
      await record({ task: args.task, provider, model: 'desconhecido', inputTokens: null, outputTokens: null, ms: now() - started, ok: false, workspaceId: args.workspaceId }).catch(() => undefined);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Nenhuma IA respondeu.');
}
