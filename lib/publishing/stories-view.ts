// Os stories como a tela os recebe, e as regras puras de mostrá-los: resumo, "poucos espectadores", navegação.
// Sem imports de servidor: este arquivo vai para o navegador. Nunca leva token nem o ID da mídia.

/** Os números de um story. `null` é "a Meta não devolveu"; zero é zero de verdade. */
export interface StoryValues {
  reach: number | null;
  views: number | null;
  replies: number | null;
  shares: number | null;
  follows: number | null;
  profileVisits: number | null;
  totalInteractions: number | null;
  /** Navegação: toques para avançar, toques para voltar, saídas e passadas para o próximo story. */
  tapsForward: number | null;
  tapsBack: number | null;
  exits: number | null;
  nextStory: number | null;
}

export const STORY_VALUE_KEYS = [
  'reach',
  'views',
  'replies',
  'shares',
  'follows',
  'profileVisits',
  'totalInteractions',
  'tapsForward',
  'tapsBack',
  'exits',
  'nextStory'
] as const satisfies readonly (keyof StoryValues)[];

/** Nome de cada número para o dono. */
export const STORY_VALUE_LABEL: Record<keyof StoryValues, string> = {
  reach: 'alcance',
  views: 'visualizações',
  replies: 'respostas',
  shares: 'compartilhamentos',
  follows: 'seguidores ganhos',
  profileVisits: 'visitas ao perfil',
  totalInteractions: 'interações',
  tapsForward: 'toques para avançar',
  tapsBack: 'toques para voltar',
  exits: 'saídas',
  nextStory: 'passadas para o próximo story'
};

export function emptyStoryValues(): StoryValues {
  return Object.fromEntries(STORY_VALUE_KEYS.map((k) => [k, null])) as unknown as StoryValues;
}

/** Texto gravado quando a Meta recusa os números por falta de espectadores (E10-REQ-10). */
export const FEW_VIEWERS_MOTIVO = 'Poucos espectadores: a Meta só mostra os números de um story com 5 espectadores ou mais.';

/** A coleta foi recusada por poucos espectadores (e não por erro de integração)? */
export function isFewViewersMotivo(motivo: string | null | undefined): boolean {
  return typeof motivo === 'string' && motivo.startsWith('Poucos espectadores');
}

/** Uma coleta da série de um story. */
export interface StoryCollectionView {
  collectedAt: string;
  ok: boolean;
  /** Motivo da falha ou aviso de números que faltaram. */
  motivo: string | null;
  /** Nulo nas coletas que não trouxeram números. */
  valores: StoryValues | null;
}

export interface StoryView {
  /** Identificador interno do painel (não é o da Meta). */
  id: string;
  tipo: 'imagem' | 'video';
  permalink: string | null;
  miniatura: string | null;
  /** Início da legenda, se houver. */
  legenda: string | null;
  publicadoEm: string;
  expiraEm: string;
  /** Deixou de aparecer na lista da Meta (passou das 24 h ou foi apagado). */
  expirado: boolean;
  /** Última coleta com números. Nula se nunca veio nada. */
  ultima: { collectedAt: string; valores: StoryValues; aviso: string | null } | null;
  /** Última tentativa, com sucesso ou não. */
  tentativa: { collectedAt: string; ok: boolean; motivo: string | null } | null;
  /** Todas as coletas, da mais antiga à mais recente. */
  serie: StoryCollectionView[];
}

/** Resumo do botão "Atualizar agora" e do job (só contagens). */
export interface StoriesRefreshSummary {
  /** Stories ativos encontrados na Meta. */
  listados: number;
  coletadas: number;
  falhas: number;
  /** Recusados por poucos espectadores. Não entram em `falhas`. */
  poucosEspectadores: number;
  puladas: number;
  adiadas: number;
  /** Stories que deixaram de aparecer na lista e foram marcados como expirados. */
  expirados: number;
  /** Empresas cuja conta estava sem conexão válida ou cuja listagem falhou. */
  contasComProblema: number;
}

export type StoryStatus = 'numeros' | 'poucos-espectadores' | 'sem-numeros' | 'aguardando';

/**
 * Situação dos números de um story para a tela: com números, recusado por poucos espectadores, sem números (a coleta
 * falhou ou a Meta não os devolveu) ou aguardando a primeira coleta.
 */
export function storyStatus(story: StoryView): StoryStatus {
  if (story.ultima) return 'numeros';
  if (!story.tentativa) return 'aguardando';
  return isFewViewersMotivo(story.tentativa.motivo) ? 'poucos-espectadores' : 'sem-numeros';
}

/** A Meta entregou algum número de navegação? Só então a tela mostra a navegação. */
export function hasNavigation(values: StoryValues | null | undefined): boolean {
  return !!values && (values.tapsForward !== null || values.tapsBack !== null || values.exits !== null || values.nextStory !== null);
}

export interface StoriesSummary {
  /** Todos os stories da lista (com ou sem números). */
  count: number;
  /** Quantos têm números. */
  withNumbers: number;
  poucosEspectadores: number;
  semNumeros: number;
  /** Alcance médio dos que têm alcance; nulo se nenhum tem. */
  reachAverage: number | null;
  /** Saídas ÷ alcance, em %, só dos stories que têm os dois números; nulo se nenhum tem. */
  exitRate: number | null;
  /** Soma das respostas dos que têm esse número; nula se nenhum tem. */
  replies: number | null;
  /** O story com mais respostas (entre os que têm esse número e ao menos 1 resposta). */
  bestId: string | null;
}

/** Resumo da tela. Número que a Meta não deu fica de fora das contas; nunca vira zero. */
export function summarizeStories(stories: readonly StoryView[]): StoriesSummary {
  const statuses = stories.map(storyStatus);
  const reaches = stories.flatMap((s) => (s.ultima && s.ultima.valores.reach !== null ? [s.ultima.valores.reach] : []));
  const withRates = stories.flatMap((s) => {
    const v = s.ultima?.valores;
    return v && v.exits !== null && v.reach !== null && v.reach > 0 ? [{ exits: v.exits, reach: v.reach }] : [];
  });
  const withReplies = stories.flatMap((s) => (s.ultima && s.ultima.valores.replies !== null ? [{ id: s.id, replies: s.ultima.valores.replies }] : []));
  const best = [...withReplies].sort((a, b) => b.replies - a.replies)[0];

  const reachSum = withRates.reduce((sum, x) => sum + x.reach, 0);
  const exitSum = withRates.reduce((sum, x) => sum + x.exits, 0);
  return {
    count: stories.length,
    withNumbers: statuses.filter((s) => s === 'numeros').length,
    poucosEspectadores: statuses.filter((s) => s === 'poucos-espectadores').length,
    semNumeros: statuses.filter((s) => s === 'sem-numeros').length,
    reachAverage: reaches.length ? Math.round(reaches.reduce((a, b) => a + b, 0) / reaches.length) : null,
    exitRate: withRates.length && reachSum > 0 ? Math.round((exitSum / reachSum) * 1000) / 10 : null,
    replies: withReplies.length ? withReplies.reduce((sum, x) => sum + x.replies, 0) : null,
    bestId: best && best.replies > 0 ? best.id : null
  };
}

/** Resumo do botão em português, sem esconder as falhas. */
export function describeStoriesRefresh(s: StoriesRefreshSummary): string {
  const parts: string[] = [];
  if (s.listados === 0 && s.contasComProblema === 0) return 'Nenhum story ativo agora. Os stories ficam na Meta por 24 horas.';
  if (s.coletadas) parts.push(`${s.coletadas} ${s.coletadas === 1 ? 'story atualizado' : 'stories atualizados'}`);
  if (s.poucosEspectadores) parts.push(`${s.poucosEspectadores} com poucos espectadores`);
  if (s.falhas) parts.push(`${s.falhas} ${s.falhas === 1 ? 'falhou' : 'falharam'} (o motivo está no story)`);
  if (s.puladas) parts.push(`${s.puladas} já ${s.puladas === 1 ? 'estava atualizado' : 'estavam atualizados'}`);
  if (s.adiadas) parts.push(`${s.adiadas} ${s.adiadas === 1 ? 'ficou' : 'ficaram'} para o próximo clique`);
  if (s.contasComProblema) parts.push('a conta do Instagram precisa de atenção (Ajustes > Instagram)');
  return parts.length ? `${parts.join('; ')}.` : 'Nada para atualizar agora.';
}
