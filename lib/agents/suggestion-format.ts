// Formatos e limites das sugestões dos agentes. Sem imports de servidor: a tela do Calendário e as rotas usam o mesmo
// arquivo (importar `strategist.ts` na tela levaria as bibliotecas das IAs junto).

/** Os formatos que o Estrategista pode sugerir. */
export const SUGGESTION_FORMATS = ['feed', 'carrossel', 'reel', 'story'] as const;
export type SuggestionFormat = (typeof SUGGESTION_FORMATS)[number];
export const SUGGESTION_FORMAT_LABELS: Record<SuggestionFormat, string> = { feed: 'Feed', carrossel: 'Carrossel', reel: 'Reel', story: 'Story' };

export const PROPOSAL_LIMITS = { tema: 120, objetivo: 200, ocasiao: 120, justificativa: 400 } as const;

export const COUNT_DEFAULT = 8;
export const COUNT_MIN = 4;
export const COUNT_MAX = 16;

const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** "Carrossel", "reels", "stories" etc. viram um dos formatos; qualquer outra coisa é null. */
export function normalizeFormat(value: unknown): SuggestionFormat | null {
  if (typeof value !== 'string') return null;
  const v = stripAccents(value).toLowerCase().trim();
  if (v === 'feed' || v === 'post' || v === 'imagem') return 'feed';
  if (v === 'carrossel' || v === 'carousel') return 'carrossel';
  if (v === 'reel' || v === 'reels') return 'reel';
  if (v === 'story' || v === 'stories' || v === 'storie') return 'story';
  return null;
}
