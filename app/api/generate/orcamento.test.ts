// Teto diário de gasto com IA nas rotas de geração: passou do teto, a rota recusa com 429 antes de chamar qualquer IA.
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  process.env.OPENAI_API_KEY = 'teste-openai';
  return { runOpenAI: vi.fn(), guard: vi.fn() };
});

vi.mock('@/lib/ai/budget-guard', () => ({ assertWithinDailyBudget: h.guard }));
vi.mock('@/lib/generate/providers', () => ({ RUNNERS: { openai: h.runOpenAI, gemini: h.runOpenAI, claude: h.runOpenAI } }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/lib/db', () => ({ currentWorkspaceId: async () => 'workspace-teste' }));

import { ApiError } from '@/lib/api-error';
import { POST as generate } from './route';
import { POST as analyze } from '@/app/api/analyze/route';

const post = (url: string, body: unknown) => new Request(url, { method: 'POST', body: JSON.stringify(body) });

async function readBody(res: Response): Promise<{ error?: string }> {
  // As rotas respondem 200 na hora e mandam espaços até terminar (keep-alive): o erro vem no corpo
  return JSON.parse(await res.text());
}

describe('teto diário nas rotas de geração', () => {
  it('/api/generate recusa com a mensagem do teto sem chamar a IA', async () => {
    h.guard.mockRejectedValueOnce(new ApiError('O teto diário de gasto com IA foi alcançado hoje.', 429));
    const body = await readBody(await generate(post('http://x/api/generate', { topic: 'Dia do cliente', formato: 'instagram-feed-quadrado' })));
    expect(body.error).toContain('teto diário');
    expect(h.runOpenAI).not.toHaveBeenCalled();
  });

  it('/api/analyze recusa com a mensagem do teto sem chamar a IA', async () => {
    h.guard.mockRejectedValueOnce(new ApiError('O teto diário de gasto com IA foi alcançado hoje.', 429));
    const body = await readBody(await analyze(post('http://x/api/analyze', { imagens: [] })));
    expect(body.error).toContain('teto diário');
    expect(h.runOpenAI).not.toHaveBeenCalled();
  });
});
