import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ create: vi.fn(), workspace: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ aiUsage: { create: h.create } }) }));
vi.mock('@/lib/db', () => ({ currentWorkspaceId: h.workspace }));

import { geminiTokens, openaiTokens, claudeTokens, tracked } from './track';
import { eventCostMicroUsd, recordAiUsage, type AiUsageEvent } from './usage';

const event = (over: Partial<AiUsageEvent> = {}): AiUsageEvent => ({
  task: 'texto-post',
  provider: 'openai',
  model: 'gpt-4o-mini',
  inputTokens: 2000,
  outputTokens: 500,
  ms: 1234.6,
  ok: true,
  workspaceId: 'w1',
  ...over
});

beforeEach(() => {
  h.create.mockReset().mockResolvedValue({});
  h.workspace.mockReset().mockResolvedValue('w-atual');
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('recordAiUsage', () => {
  it('grava uma linha com o custo estimado em micro-dólares e os números inteiros', async () => {
    await recordAiUsage(event());
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.create.mock.calls[0][0].data).toEqual({
      workspaceId: 'w1',
      task: 'texto-post',
      provider: 'openai',
      model: 'gpt-4o-mini',
      inputTokens: 2000,
      outputTokens: 500,
      costMicroUsd: 600, // (2000 × 0,15 + 500 × 0,60) por milhão = US$ 0,0006
      ms: 1235,
      ok: true
    });
  });

  it('sem workspaceId usa a empresa atual', async () => {
    await recordAiUsage(event({ workspaceId: undefined }));
    expect(h.create.mock.calls[0][0].data.workspaceId).toBe('w-atual');
  });

  it('modelo desconhecido ou tokens ausentes: custo null, nunca zero', async () => {
    await recordAiUsage(event({ model: 'modelo-novo' }));
    await recordAiUsage(event({ inputTokens: null }));
    expect(h.create.mock.calls.map((c) => c[0].data.costMicroUsd)).toEqual([null, null]);
  });

  it('chamada que falhou não tem custo; imagem usa o preço por imagem', () => {
    expect(eventCostMicroUsd(event({ ok: false }))).toBeNull();
    expect(eventCostMicroUsd(event({ provider: 'openai', model: 'dall-e-3', inputTokens: null, outputTokens: null, images: 1 }))).toBe(40_000);
  });

  it('nunca lança, mesmo com o banco fora, e registra só o nome do erro', async () => {
    h.create.mockRejectedValue(Object.assign(new Error('Access denied for user root@10.0.0.5'), { name: 'PrismaClientInitializationError' }));
    await expect(recordAiUsage(event())).resolves.toBeUndefined();
    const logged = JSON.stringify(vi.mocked(console.warn).mock.calls);
    expect(logged).toContain('PrismaClientInitializationError');
    expect(logged).not.toContain('10.0.0.5');
  });

  it('nunca lança quando nem a empresa atual se resolve', async () => {
    h.workspace.mockRejectedValue(new Error('sem banco'));
    await expect(recordAiUsage(event({ workspaceId: undefined }))).resolves.toBeUndefined();
    expect(h.create).not.toHaveBeenCalled();
  });
});

describe('tracked', () => {
  it('devolve a resposta intacta e registra os tokens que o provedor informou', async () => {
    const events: AiUsageEvent[] = [];
    const res = { usage: { prompt_tokens: 10, completion_tokens: 4 }, extra: 'x' };
    const out = await tracked({ task: 'analise-marca', provider: 'openai', model: 'gpt-4o' }, async () => res, openaiTokens, { record: async (e) => void events.push(e), now: () => 5 });
    expect(out).toBe(res);
    expect(events).toEqual([{ task: 'analise-marca', provider: 'openai', model: 'gpt-4o', inputTokens: 10, outputTokens: 4, ms: 0, ok: true }]);
  });

  it('registra a falha e repassa o mesmo erro', async () => {
    const events: AiUsageEvent[] = [];
    const boom = new Error('429');
    await expect(tracked({ task: 'texto-post', provider: 'claude', model: 'claude-sonnet-5-5' }, async () => Promise.reject(boom), claudeTokens, { record: async (e) => void events.push(e) })).rejects.toBe(boom);
    expect(events[0]).toMatchObject({ ok: false, inputTokens: null, outputTokens: null });
  });

  it('um registro que falha não derruba a chamada', async () => {
    await expect(tracked({ task: 'texto-post', provider: 'gemini', model: 'gemini-3.5-flash' }, async () => 'ok', geminiTokens, { record: async () => Promise.reject(new Error('x')) })).resolves.toBe('ok');
  });

  it('resposta sem uso vira tokens null', () => {
    expect(openaiTokens({})).toEqual({ inputTokens: null, outputTokens: null });
    expect(geminiTokens({ usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 3 } })).toEqual({ inputTokens: 7, outputTokens: 3 });
    expect(geminiTokens({ usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 3, thoughtsTokenCount: 5 } })).toEqual({ inputTokens: 7, outputTokens: 8 });
    expect(claudeTokens(null)).toEqual({ inputTokens: null, outputTokens: null });
  });
});
