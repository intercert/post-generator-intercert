// Uma função por IA de texto; cada uma devolve o texto bruto do modelo.
import { anthropic, gemini, openai, type ProviderId, tryModels } from '@/lib/ai-clients';
import { claudeTokens, geminiTokens, openaiTokens, tracked } from '@/lib/ai/track';
import { type Brand } from '@/lib/brand';
import { type PostFormat } from '@/lib/formats';
import { buildSystemPrompt, userMessage } from '@/lib/generate/system-prompt';
import { type PostRequest, type Variety } from '@/lib/generate/types';

// Cada helper devolve o texto bruto do modelo; a validação é única e fica em parsePost.
async function runOpenAI(req: PostRequest, format: PostFormat, brand: Brand, variety: Variety): Promise<string> {
  if (!openai) throw new Error('Chave da OpenAI não configurada.');
  const client = openai;
  const model = 'gpt-4o-mini';
  const res = await tracked(
    { task: 'texto-post', provider: 'openai', model },
    () =>
      client.chat.completions.create({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildSystemPrompt(format, brand, variety) },
          { role: 'user', content: userMessage(req) }
        ]
      }),
    openaiTokens
  );
  return res.choices[0]?.message?.content ?? '';
}

async function runGemini(req: PostRequest, format: PostFormat, brand: Brand, variety: Variety): Promise<string> {
  if (!gemini) throw new Error('Chave do Gemini não configurada.');
  const client = gemini;
  const response = await tryModels(['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'], (model) =>
    tracked(
      { task: 'texto-post', provider: 'gemini', model },
      () =>
        client.models.generateContent({
          model,
          contents: userMessage(req),
          config: {
            systemInstruction: buildSystemPrompt(format, brand, variety),
            responseMimeType: 'application/json'
          }
        }),
      geminiTokens
    )
  );
  return response.text ?? '';
}

async function runClaude(req: PostRequest, format: PostFormat, brand: Brand, variety: Variety): Promise<string> {
  if (!anthropic) throw new Error('Chave do Claude não configurada.');
  const client = anthropic;
  const model = 'claude-sonnet-5-5';
  const res = await tracked(
    { task: 'texto-post', provider: 'claude', model },
    () =>
      client.messages.create({
        model,
        max_tokens: 1500,
        system: buildSystemPrompt(format, brand, variety),
        messages: [{ role: 'user', content: userMessage(req) }]
      }),
    claudeTokens
  );
  const block = res.content.find((b) => b.type === 'text');
  if (!block || block.type !== 'text') throw new Error('Resposta do Claude sem texto.');
  return block.text;
}

export const RUNNERS: Record<ProviderId, (req: PostRequest, format: PostFormat, brand: Brand, variety: Variety) => Promise<string>> = {
  openai: runOpenAI,
  gemini: runGemini,
  claude: runClaude
};
