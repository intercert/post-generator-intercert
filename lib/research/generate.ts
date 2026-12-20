// Faz a pesquisa: busca na web (lib/research/search.ts) e pede à IA para organizar o apurado. Se a organização falhar,
// o que já foi pesquisado (e pago) é entregue como texto corrido, com as fontes. Sem busca, não há relatório.
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { extractJsonObject, type ProviderId } from '@/lib/ai-clients';
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { buildReportSystem, buildReportUser, buildSearchSystem, buildSearchUser } from '@/lib/research/prompt';
import { NO_SEARCH_PROVIDER, type SearchAnswer, type SearchArgs } from '@/lib/research/search';
import type { ResearchReport, ResearchRequest } from '@/lib/research/types';
import { validateReport } from '@/lib/research/validate';
import { clip, TITLE_MAX } from '@/lib/strategy/text';

export const NOTICE_CHECK = 'Pesquisa feita por IA na web: confira as fontes antes de decidir.';
export const NOTICE_UNORGANIZED = 'Não foi possível separar o resultado em seções; abaixo está o texto da pesquisa.';

export interface GenerateResearchDeps {
  request: ResearchRequest;
  brand: Brand;
  /** `businessText` da Ficha do negócio, para as ideias. */
  ficha?: string;
  provider: ProviderId | null;
  search: (args: SearchArgs) => Promise<SearchAnswer & { provider: ProviderId }>;
  complete: (args: CompleteArgs) => Promise<CompleteResult>;
  workspaceId?: string;
}

export async function generateResearch(deps: GenerateResearchDeps): Promise<ResearchReport> {
  const { request, brand, workspaceId } = deps;
  if (!deps.provider) throw new ApiError(NO_SEARCH_PROVIDER, 503);
  const found = await deps.search({ provider: deps.provider, system: buildSearchSystem(), user: buildSearchUser(request), workspaceId });

  let report: ResearchReport | null = null;
  try {
    const answer = await deps.complete({
      task: 'pesquisa-mercado',
      provider: found.provider,
      system: buildReportSystem(),
      user: buildReportUser(request, found.text, brand, deps.ficha),
      json: true,
      maxTokens: 8000,
      workspaceId
    });
    report = validateReport(extractJsonObject(answer.text), request, found.text, found.sources);
  } catch (error) {
    console.warn('Não foi possível organizar a pesquisa:', error instanceof Error ? error.name : 'erro desconhecido');
  }

  if (report) return { ...report, avisos: [...new Set([NOTICE_CHECK, ...report.avisos])] };
  return {
    titulo: clip(request.pergunta, TITLE_MAX),
    resumo: found.text.trim().slice(0, 12000),
    panorama: [],
    concorrentes: [],
    oportunidades: [],
    ameacas: [],
    palavrasChave: [],
    ideias: [],
    fontes: found.sources,
    avisos: [NOTICE_UNORGANIZED, NOTICE_CHECK]
  };
}
