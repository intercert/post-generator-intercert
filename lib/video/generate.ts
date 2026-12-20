// Monta o roteiro: pede à IA (tarefa `roteiro-video`) e confere; se a IA faltar, falhar ou vier inválida, vale o modelo
// padrão. SÓ ESCREVE: nenhum vídeo é gravado nem publicado. A IA entra por parâmetro.
import { extractJsonObject, type ProviderId } from '@/lib/ai-clients';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { scriptDeterministic } from '@/lib/video/fallback';
import { buildVideoSystem, buildVideoUser } from '@/lib/video/prompt';
import { VIDEO_LIMITS, type VideoBrief, type VideoScript, type VideoView } from '@/lib/video/types';
import { validateAiScript } from '@/lib/video/validate';

export const NOTICE_NO_AI = 'Nenhuma IA de texto está configurada; este é o roteiro padrão para o seu pedido.';
export const NOTICE_AI_ERROR = 'A IA não conseguiu escrever o roteiro agora; este é o roteiro padrão para o seu pedido.';
export const NOTICE_AI_INVALID = 'A IA devolveu um roteiro que não passou na conferência; este é o roteiro padrão para o seu pedido.';

const MARKERS: readonly [string, string][] = [
  ['[preço]', 'Qual é o preço? Troque [preço] pelo valor certo antes de produzir.'],
  ['[desconto]', 'Qual é o desconto? Troque [desconto] pelo valor e pela condição antes de produzir.'],
  ['[prazo]', 'Qual é o prazo? Troque [prazo] pela data certa antes de produzir.'],
  ['[link]', 'Qual é o link? Troque [link] pelo endereço certo antes de publicar.']
];

/** O que falta no pedido e faz diferença no roteiro (frases fixas, não dependem da IA). */
export function missingDataNotices(script: VideoScript): string[] {
  const all = JSON.stringify([script.cenas, script.gancho, script.chamadaFinal, script.legenda]);
  return MARKERS.filter(([marker]) => all.includes(marker)).map(([, notice]) => notice);
}

export interface GenerateVideoDeps {
  brief: VideoBrief;
  brand: Brand;
  /** O bloco da memória do cliente; vazio ou ausente: o prompt não muda. */
  memoria?: string;
  /** `businessText` da Ficha do negócio: vai no prompt e vale como fonte na conferência. */
  ficha?: string;
  /** `completeText` (que já confere o teto de gasto) ou um simulado. Sem ele, vale o modelo. */
  complete?: (args: CompleteArgs) => Promise<CompleteResult>;
  provider: ProviderId | null;
  workspaceId?: string;
}

export interface GeneratedVideo {
  script: VideoScript;
  origem: VideoView['origem'];
}

/** Nunca repassa a mensagem do provedor (pode citar a chave). Só uma recusa do app (`ApiError`, como o teto, 429) sobe. */
export async function generateVideoScript(deps: GenerateVideoDeps): Promise<GeneratedVideo> {
  const { brief, brand } = deps;
  const finish = (script: VideoScript, origem: GeneratedVideo['origem'], notice?: string): GeneratedVideo => {
    const avisos = [...new Set([...(notice ? [notice] : []), ...missingDataNotices(script), ...script.avisos])].slice(0, VIDEO_LIMITS.itens);
    return { script: { ...script, avisos }, origem };
  };
  const fallback = (notice: string) => finish(scriptDeterministic(brief, brand), 'modelo', notice);
  if (!deps.complete || !deps.provider) return fallback(NOTICE_NO_AI);

  let answer: CompleteResult;
  try {
    answer = await deps.complete({
      task: 'roteiro-video',
      provider: deps.provider,
      system: buildVideoSystem(),
      user: buildVideoUser(brief, brand, deps.memoria, deps.ficha),
      json: true,
      maxTokens: 6000,
      workspaceId: deps.workspaceId
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return fallback(NOTICE_AI_ERROR);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = extractJsonObject(answer.text);
  } catch {
    return fallback(NOTICE_AI_INVALID);
  }
  const script = validateAiScript(parsed, brief, brand, deps.ficha);
  return script ? finish(script, 'ia') : fallback(NOTICE_AI_INVALID);
}
