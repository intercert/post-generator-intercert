// Busca na web de verdade, pela ferramenta nativa de cada provedor: web search da Anthropic, grounding com Google Search
// no Gemini e web search da OpenAI (Responses API). Como `lib/ai/complete.ts`: confere o teto de gasto antes, cai para o
// próximo provedor configurado e registra o uso de cada tentativa. Os links saem SÓ dos metadados da busca.
import type Anthropic from '@anthropic-ai/sdk';
import { assertWithinDailyBudget } from '@/lib/ai/budget-guard';
import { recordAiUsage, type AiTask, type AiUsageEvent } from '@/lib/ai/usage';
import { anthropic, gemini, IS_CONFIGURED, openai, PROVIDER_IDS, tryModels, withRetry, type ProviderId } from '@/lib/ai-clients';
import { GEMINI_STRONG } from '@/lib/ai/models';
import { geminiTokens } from '@/lib/ai/track';
import { ApiError } from '@/lib/api-error';
import { markers, sourceCollector, stripLinks } from '@/lib/research/sources';
import type { ResearchSource } from '@/lib/research/types';

export interface SearchArgs {
  provider: ProviderId;
  system: string;
  user: string;
  workspaceId?: string;
}

export interface SearchAnswer {
  /** O que a IA apurou, com marcas [n] depois dos trechos citados. */
  text: string;
  sources: ResearchSource[];
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  /** Quantas buscas foram feitas (cobradas à parte dos tokens). */
  searches: number;
}

export type SearchRunner = (args: Pick<SearchArgs, 'system' | 'user'>) => Promise<SearchAnswer>;

export const NO_SEARCH_PROVIDER = 'Nenhuma IA com busca na web está configurada. Adicione a chave do Gemini, da Anthropic ou da OpenAI no servidor para pesquisar.';
export const SEARCH_FAILED = 'A busca na web não respondeu agora, então não há relatório. Tente de novo em instantes.';

const TASK: AiTask = 'pesquisa-mercado';
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const MAX_SEARCHES = 6;

/* ---------- Leitura das respostas (puras) ---------- */

export function fromClaude(content: Anthropic.ContentBlock[]): Pick<SearchAnswer, 'text' | 'sources'> {
  const sources = sourceCollector();
  // Primeiro as citações, para os números começarem pelo que foi de fato usado no texto
  let text = '';
  for (const block of content) {
    if (block.type !== 'text') continue;
    const cited = (block.citations ?? []).map((c) => (c.type === 'web_search_result_location' ? sources.add(c.url, c.title) : null));
    text += stripLinks(block.text) + markers(cited);
  }
  for (const block of content) {
    // Erro de busca vem como objeto, não como lista
    if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
      for (const result of block.content) sources.add(result.url, result.title);
    }
  }
  return { text, sources: sources.list };
}

interface GeminiGrounding {
  groundingChunks?: { web?: { uri?: string; title?: string } }[];
  groundingSupports?: { segment?: { text?: string }; groundingChunkIndices?: number[] }[];
  webSearchQueries?: string[];
}

export function fromGemini(raw: string, grounding: GeminiGrounding | undefined): Pick<SearchAnswer, 'text' | 'sources'> {
  const sources = sourceCollector();
  const byChunk = (grounding?.groundingChunks ?? []).map((c) => sources.add(c.web?.uri, c.web?.title));
  let text = raw;
  for (const support of grounding?.groundingSupports ?? []) {
    const segment = support.segment?.text;
    const at = segment ? text.indexOf(segment) : -1;
    if (!segment || at < 0) continue;
    const end = at + segment.length;
    text = text.slice(0, end) + markers((support.groundingChunkIndices ?? []).map((i) => byChunk[i] ?? null)) + text.slice(end);
  }
  return { text: stripLinks(text), sources: sources.list };
}

interface OpenaiItem {
  type: string;
  content?: { type: string; text?: string; annotations?: { type: string; url?: string; title?: string; end_index?: number }[] }[];
  action?: { type?: string; sources?: { url?: string }[] };
}

export function fromOpenai(output: OpenaiItem[]): Pick<SearchAnswer, 'text' | 'sources'> {
  const sources = sourceCollector();
  let text = '';
  for (const item of output) {
    for (const part of item.type === 'message' ? (item.content ?? []) : []) {
      if (part.type !== 'output_text' || !part.text) continue;
      const length = part.text.length;
      // De trás para a frente, para as posições continuarem valendo depois de inserir as marcas
      const cites = (part.annotations ?? [])
        .filter((a) => a.type === 'url_citation')
        .map((a) => ({ end: a.end_index ?? length, n: sources.add(a.url, a.title) }))
        .sort((a, b) => b.end - a.end);
      let marked = part.text;
      for (const c of cites) marked = marked.slice(0, c.end) + markers([c.n]) + marked.slice(c.end);
      text += stripLinks(marked);
    }
  }
  for (const item of output) {
    if (item.type === 'web_search_call') for (const s of item.action?.sources ?? []) sources.add(s.url);
  }
  return { text, sources: sources.list };
}

/* ---------- Chamadas ---------- */

export const SEARCH_RUNNERS: Record<ProviderId, SearchRunner> = {
  async claude({ system, user }) {
    if (!anthropic) throw new Error('Chave do Claude não configurada.');
    const client = anthropic;
    const model = 'claude-sonnet-5-5';
    const messages: Anthropic.MessageParam[] = [{ role: 'user', content: user }];
    const content: Anthropic.ContentBlock[] = [];
    let inputTokens = 0;
    let outputTokens = 0;
    let searches = 0;
    // `pause_turn`: a busca é longa e o servidor pede para continuar de onde parou
    for (let turn = 0; turn < 3; turn++) {
      const res = await withRetry(() =>
        client.messages.create({
          model,
          max_tokens: 8000,
          system,
          messages,
          // `direct`: sem o filtro por código, para as citações virem no texto
          tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: MAX_SEARCHES, allowed_callers: ['direct'] }]
        })
      );
      content.push(...res.content);
      inputTokens += num(res.usage?.input_tokens) ?? 0;
      outputTokens += num(res.usage?.output_tokens) ?? 0;
      searches += num(res.usage?.server_tool_use?.web_search_requests) ?? 0;
      if (res.stop_reason === 'refusal') throw new Error('O Claude recusou a pesquisa.');
      if (res.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: res.content });
    }
    return { ...fromClaude(content), model, inputTokens, outputTokens, searches };
  },
  async gemini({ system, user }) {
    if (!gemini) throw new Error('Chave do Gemini não configurada.');
    const client = gemini;
    let model = GEMINI_STRONG[0];
    const res = await tryModels(GEMINI_STRONG, (m) => {
      model = m;
      return client.models.generateContent({ model: m, contents: user, config: { systemInstruction: system, tools: [{ googleSearch: {} }] } });
    });
    const grounding = res.candidates?.[0]?.groundingMetadata;
    return {
      ...fromGemini(res.text ?? '', grounding),
      model,
      inputTokens: num(res.usageMetadata?.promptTokenCount),
      outputTokens: geminiTokens(res).outputTokens,
      searches: grounding?.webSearchQueries?.length ?? 0
    };
  },
  async openai({ system, user }) {
    if (!openai) throw new Error('Chave da OpenAI não configurada.');
    const client = openai;
    const model = 'gpt-4o-mini';
    const res = await withRetry(() =>
      client.responses.create({
        model,
        instructions: system,
        input: user,
        tools: [{ type: 'web_search' }],
        // Obriga a busca: sem isto o modelo pode responder de memória
        tool_choice: 'required',
        include: ['web_search_call.action.sources']
      })
    );
    const output = res.output as unknown as OpenaiItem[];
    return {
      ...fromOpenai(output),
      model,
      inputTokens: num(res.usage?.input_tokens),
      outputTokens: num(res.usage?.output_tokens),
      searches: output.filter((i) => i.type === 'web_search_call').length
    };
  }
};

export interface SearchDeps {
  runners?: Record<ProviderId, SearchRunner>;
  configured?: Record<ProviderId, boolean>;
  record?: (event: AiUsageEvent) => Promise<void>;
  now?: () => number;
  /** Padrão: os tetos de gasto (erro 429). */
  beforeCall?: (args: SearchArgs) => Promise<void>;
}

/**
 * Pesquisa na web. Tenta o provedor pedido e depois os outros configurados. Só devolve resposta com texto E fontes: sem
 * fonte não dá para dizer que foi pesquisado. Nenhum serviu: ApiError com mensagem clara (nunca a do provedor).
 */
export async function searchWeb(args: SearchArgs, deps: SearchDeps = {}): Promise<SearchAnswer & { provider: ProviderId }> {
  const runners = deps.runners ?? SEARCH_RUNNERS;
  const configured = deps.configured ?? IS_CONFIGURED;
  const record = deps.record ?? recordAiUsage;
  const now = deps.now ?? Date.now;

  const order = [args.provider, ...PROVIDER_IDS.filter((p) => p !== args.provider)].filter((p) => configured[p]);
  if (order.length === 0) throw new ApiError(NO_SEARCH_PROVIDER, 503);
  await (deps.beforeCall ?? ((a: SearchArgs) => assertWithinDailyBudget(a.workspaceId)))(args);

  for (const provider of order) {
    const started = now();
    const base = { task: TASK, provider, workspaceId: args.workspaceId };
    try {
      const answer = await runners[provider](args);
      const { model, inputTokens, outputTokens, searches } = answer;
      await record({ ...base, model, inputTokens, outputTokens, searches, ms: now() - started, ok: true }).catch(() => undefined);
      if (answer.text.trim() && answer.sources.length > 0) return { ...answer, provider };
      console.warn(`A busca de ${provider} voltou sem fontes.`);
    } catch (error) {
      console.warn(`A busca de ${provider} falhou:`, error instanceof Error ? error.name : 'erro desconhecido');
      await record({ ...base, model: 'desconhecido', inputTokens: null, outputTokens: null, ms: now() - started, ok: false }).catch(() => undefined);
    }
  }
  throw new ApiError(SEARCH_FAILED, 502);
}
