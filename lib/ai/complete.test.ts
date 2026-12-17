import { describe, expect, it, vi } from 'vitest';
import { completeText, type Runner } from './complete';
import type { AiUsageEvent } from './usage';

const ok = (text: string): Runner => async () => ({ text, model: 'm', inputTokens: 10, outputTokens: 5 });
const fail: Runner = async () => {
  throw new Error('caiu');
};
const base = { task: 'pauta-mensal' as const, system: 's', user: 'u' };

describe('completeText', () => {
  it('usa o provedor pedido e registra o uso com a tarefa', async () => {
    const events: AiUsageEvent[] = [];
    const out = await completeText(
      { ...base, provider: 'claude', workspaceId: 'w1' },
      { runners: { claude: ok('oi'), openai: fail, gemini: fail }, configured: { claude: true, openai: true, gemini: true }, record: async (e) => void events.push(e), now: () => 1000 }
    );
    expect(out).toEqual({ text: 'oi', provider: 'claude', model: 'm' });
    expect(events).toEqual([{ task: 'pauta-mensal', provider: 'claude', model: 'm', inputTokens: 10, outputTokens: 5, ms: 0, ok: true, workspaceId: 'w1' }]);
  });

  it('cai para o próximo configurado quando o primeiro falha, e registra a falha', async () => {
    const events: AiUsageEvent[] = [];
    const out = await completeText(
      { ...base, provider: 'claude' },
      { runners: { claude: fail, openai: ok('b'), gemini: fail }, configured: { claude: true, openai: true, gemini: false }, record: async (e) => void events.push(e) }
    );
    expect(out.provider).toBe('openai');
    expect(events.map((e) => [e.provider, e.ok])).toEqual([['claude', false], ['openai', true]]);
  });

  it('pula quem não tem chave e falha com erro claro quando nenhum está configurado', async () => {
    const runClaude = vi.fn(ok('x'));
    await expect(
      completeText({ ...base, provider: 'claude' }, { runners: { claude: runClaude, openai: ok('x'), gemini: ok('x') }, configured: { claude: false, openai: false, gemini: false } })
    ).rejects.toThrow('Nenhuma IA de texto');
    expect(runClaude).not.toHaveBeenCalled();
  });

  it('um registro que falha não derruba a resposta', async () => {
    const out = await completeText(
      { ...base, provider: 'openai' },
      { runners: { claude: fail, openai: ok('certo'), gemini: fail }, configured: { claude: true, openai: true, gemini: true }, record: async () => Promise.reject(new Error('banco fora')) }
    );
    expect(out.text).toBe('certo');
  });

  it('o verificador antes da chamada pode recusar, e então nenhuma IA é chamada nem registrada', async () => {
    const runClaude = vi.fn(ok('x'));
    const record = vi.fn(async () => undefined);
    const refusal = Object.assign(new Error('teto do dia'), { status: 429 });
    await expect(
      completeText({ ...base, provider: 'claude' }, { runners: { claude: runClaude, openai: ok('x'), gemini: ok('x') }, configured: { claude: true, openai: true, gemini: true }, record, beforeCall: async () => Promise.reject(refusal) })
    ).rejects.toBe(refusal);
    expect(runClaude).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('o verificador recebe os argumentos do pedido', async () => {
    const beforeCall = vi.fn(async () => undefined);
    await completeText({ ...base, provider: 'openai', workspaceId: 'w9' }, { runners: { claude: ok('x'), openai: ok('x'), gemini: ok('x') }, configured: { claude: true, openai: true, gemini: true }, record: async () => undefined, beforeCall });
    expect(beforeCall).toHaveBeenCalledWith(expect.objectContaining({ task: 'pauta-mensal', workspaceId: 'w9' }));
  });
});
