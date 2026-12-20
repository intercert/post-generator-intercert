import {
  POINT_KINDS,
  REVIEW_VERDICTS,
  SEVERITIES,
  type BrandReview,
  type PointKind,
  type ReviewPoint,
  type ReviewPost,
  type ReviewVerdict,
  type Severity
} from '@/lib/agents/brand-review-types';

// Regras de mostrar o cartão "Revisão da marca" da tela Criar post, sem React: rótulos, ordem por gravidade, o pedido à
// rota, a leitura da resposta e a troca de um trecho da legenda pela sugestão do Revisor.

export const VERDICT_LABELS: Record<ReviewVerdict, string> = { ok: 'OK', ajustar: 'Ajustar', revisar: 'Revisar' };

export const VERDICT_HEADLINES: Record<ReviewVerdict, string> = {
  ok: 'O texto está alinhado à marca',
  ajustar: 'Vale ajustar alguns pontos antes de publicar',
  revisar: 'Revise antes de publicar'
};

export const KIND_LABELS: Record<PointKind, string> = {
  tom: 'Tom de voz',
  termos: 'Termos e links',
  portugues: 'Português',
  promessa: 'Promessa',
  hashtags: 'Hashtags',
  tamanho: 'Tamanho'
};

export const SEVERITY_LABELS: Record<Severity, string> = { info: 'Informação', atencao: 'Atenção', grave: 'Grave' };

const SEVERITY_RANK: Record<Severity, number> = { grave: 0, atencao: 1, info: 2 };

/** Os pontos do mais grave para o mais leve; dentro da mesma gravidade, a ordem em que o Revisor os deu. */
export function orderPoints(points: ReviewPoint[]): ReviewPoint[] {
  return points
    .map((point, index) => ({ point, index }))
    .sort((a, b) => SEVERITY_RANK[a.point.gravidade] - SEVERITY_RANK[b.point.gravidade] || a.index - b.index)
    .map(({ point }) => point);
}

/** "2 graves · 1 de atenção · 3 informações"; vazio quando não há pontos. */
export function countsLine(points: ReviewPoint[]): string {
  const count = (g: Severity) => points.filter((p) => p.gravidade === g).length;
  const grave = count('grave');
  const atencao = count('atencao');
  const info = count('info');
  return [
    grave > 0 ? `${grave} ${grave === 1 ? 'grave' : 'graves'}` : '',
    atencao > 0 ? `${atencao} de atenção` : '',
    info > 0 ? `${info} ${info === 1 ? 'informação' : 'informações'}` : ''
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Identifica um ponto na lista (para lembrar quais sugestões já foram aplicadas). */
export function pointKey(point: ReviewPoint): string {
  return `${point.tipo}|${point.trecho}|${point.sugestao ?? ''}`;
}

/** O botão "Aplicar sugestão" só existe quando há sugestão, trecho e o trecho ainda está na legenda. */
export function canApplySuggestion(point: ReviewPoint, caption: string): boolean {
  return point.sugestao !== null && point.trecho !== '' && caption.includes(point.trecho);
}

/** Troca a primeira ocorrência do trecho pela sugestão. Sem trecho ou sem sugestão, devolve a legenda como está. */
export function applySuggestion(caption: string, point: ReviewPoint): { text: string; applied: boolean } {
  if (!canApplySuggestion(point, caption) || point.sugestao === null) return { text: caption, applied: false };
  const at = caption.indexOf(point.trecho);
  return { text: caption.slice(0, at) + point.sugestao + caption.slice(at + point.trecho.length), applied: true };
}

/** Os textos do post que a legenda sozinha não traz (a arte), guardados para pedir a revisão de novo. */
export interface ReviewExtra {
  eyebrow: string;
  subtitulo: string;
  itens: string[];
  cta: string;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Lê da resposta de /api/generate os textos da arte. Qualquer campo fora do formato vira vazio. */
export function reviewExtraOf(data: unknown): ReviewExtra {
  const d = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  return {
    eyebrow: text(d.eyebrow),
    subtitulo: text(d.subtitulo),
    itens: Array.isArray(d.itens) ? d.itens.filter((i): i is string => typeof i === 'string') : [],
    cta: text(d.cta)
  };
}

/** O pedido de revisão de um post: o que a tela tem, com a legenda como está agora (a editada, se foi editada). */
export function buildReviewPost(args: { titulo: string; legenda: string; formatId: string; extra: ReviewExtra | null }): ReviewPost {
  const extra = args.extra ?? { eyebrow: '', subtitulo: '', itens: [], cta: '' };
  return {
    titulo: args.titulo,
    legenda: args.legenda,
    subtitulo: extra.subtitulo,
    eyebrow: extra.eyebrow,
    itens: extra.itens,
    cta: extra.cta,
    hashtags: [],
    formato: args.formatId
  };
}

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);

/** Confere o parecer que veio da rota; o que estiver fora do formato lança erro em vez de aparecer torto na tela. */
export function parseReviewResponse(data: unknown): BrandReview {
  const body = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
  const review = body && typeof body.review === 'object' && body.review !== null ? (body.review as Record<string, unknown>) : null;
  if (!review || !isOneOf(REVIEW_VERDICTS, review.veredito) || !Array.isArray(review.pontos)) {
    throw new Error('A resposta do Revisor veio incompleta. Tente de novo.');
  }
  const pontos: ReviewPoint[] = [];
  for (const raw of review.pontos) {
    const p = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;
    if (!p || !isOneOf(POINT_KINDS, p.tipo) || !isOneOf(SEVERITIES, p.gravidade)) continue;
    if (typeof p.motivo !== 'string' || !p.motivo.trim()) continue;
    pontos.push({
      tipo: p.tipo,
      gravidade: p.gravidade,
      trecho: text(p.trecho),
      motivo: p.motivo,
      sugestao: typeof p.sugestao === 'string' && p.sugestao !== '' ? p.sugestao : null
    });
  }
  const ia = typeof review.ia === 'object' && review.ia !== null ? (review.ia as Record<string, unknown>) : {};
  return {
    veredito: review.veredito,
    pontos,
    parecer: text(review.parecer),
    ia: {
      usada: ia.usada === true,
      provider: typeof ia.provider === 'string' ? ia.provider : null,
      model: typeof ia.model === 'string' ? ia.model : null,
      aviso: typeof ia.aviso === 'string' ? ia.aviso : null
    }
  };
}
