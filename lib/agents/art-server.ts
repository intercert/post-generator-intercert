// A montagem do que a geração da arte usa no servidor: o repositório do Prisma, a IA de imagem de verdade e o teto diário
// de gasto. As rotas chamam isto; os testes trocam as peças por simuladas.
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { assertWithinDailyBudget } from '@/lib/ai/budget-guard';
import { estimateArtCost, type ArtDeps, type ArtRepo } from '@/lib/agents/art-director';
import { generateArtImage } from '@/lib/agents/art-generator';
import { prismaArtRepo } from '@/lib/agents/art-repo';
import type { ArtCostEstimate } from '@/lib/agents/art-types';

export const artRepo = (): ArtRepo => prismaArtRepo();

export function artDeps(repo: ArtRepo, workspaceId: string): ArtDeps {
  return { repo, workspaceId, generate: generateArtImage, assertBudget: (id) => assertWithinDailyBudget(id) };
}

/** Há alguma IA de imagem configurada (OpenAI ou Gemini)? */
export const hasImageAi = (): boolean => IS_CONFIGURED.openai || IS_CONFIGURED.gemini;

export const artCost = (): ArtCostEstimate => estimateArtCost(IS_CONFIGURED);
