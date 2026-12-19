// Leitura do que os agentes gravam em `AgentTask.output` e link para continuar no Criar post. Sem nenhum import pesado:
// a tela (código do navegador) também usa. Nunca confia no que está gravado: o que não bate vira vazio ou nulo.
import { readSlides } from '@/lib/agents/carousel';
import type { BrandReview, PointKind, ReviewPoint, ReviewVerdict, Severity } from '@/lib/agents/brand-review-types';
import { POINT_KINDS, REVIEW_VERDICTS, SEVERITIES } from '@/lib/agents/brand-review-types';
import type { BriefingFormat, PostDraft, ReviewOutput } from '@/lib/agents/order-types';

export const asRecord = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const asText = (v: unknown): string => (typeof v === 'string' ? v : '');

export function isFormat(v: unknown): v is BriefingFormat {
  return v === 'feed' || v === 'carrossel' || v === 'reel' || v === 'story';
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((i): i is string => typeof i === 'string') : []);

/** Lê o rascunho gravado por uma tarefa `post`; nulo se não parece um. */
export function readPostDraft(value: unknown): PostDraft | null {
  const r = asRecord(value);
  if (!asText(r.titulo).trim() && !asText(r.legenda).trim()) return null;
  const slides = readSlides(r.slides);
  return {
    ...(slides.length ? { slides } : {}),
    tema: asText(r.tema),
    formato: isFormat(r.formato) ? r.formato : 'feed',
    formatoId: asText(r.formatoId),
    layout: asText(r.layout),
    eyebrow: asText(r.eyebrow),
    titulo: asText(r.titulo),
    subtitulo: asText(r.subtitulo),
    itens: strings(r.itens),
    cta: asText(r.cta),
    legenda: asText(r.legenda),
    hashtags: strings(r.hashtags),
    provider: asText(r.provider),
    model: asText(r.model)
  };
}

const includes = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

/** Lê o parecer gravado por uma tarefa `revisao`; nulo se não parece um. */
export function readReviewOutput(value: unknown): ReviewOutput | null {
  const r = asRecord(value);
  const review = asRecord(r.review);
  if (!includes<ReviewVerdict>(REVIEW_VERDICTS, review.veredito)) return null;
  const pontos: ReviewPoint[] = (Array.isArray(review.pontos) ? review.pontos : []).flatMap((p): ReviewPoint[] => {
    const q = asRecord(p);
    if (!includes<PointKind>(POINT_KINDS, q.tipo) || !includes<Severity>(SEVERITIES, q.gravidade) || !asText(q.motivo)) return [];
    return [{ tipo: q.tipo, gravidade: q.gravidade, trecho: asText(q.trecho), motivo: asText(q.motivo), sugestao: typeof q.sugestao === 'string' ? q.sugestao : null }];
  });
  const ia = asRecord(review.ia);
  const out: BrandReview = {
    veredito: review.veredito,
    pontos,
    parecer: asText(review.parecer),
    ia: { usada: ia.usada === true, provider: typeof ia.provider === 'string' ? ia.provider : null, model: typeof ia.model === 'string' ? ia.model : null, aviso: typeof ia.aviso === 'string' ? ia.aviso : null }
  };
  return { postTaskId: asText(r.postTaskId), review: out };
}

/** O título do rascunho sem as marcas ** da frase-chave. */
export const plainTitle = (titulo: string): string => titulo.replace(/\*\*/g, '');

/**
 * Link para o Criar post com o tema (e o direcionamento) do pedido, como a tela já aceita (?tema= e ?objetivo=). A imagem
 * NÃO é gerada nos pedidos: o dono gera a arte lá, pela identidade visual da empresa.
 */
export function createPostHref(draft: Pick<PostDraft, 'tema' | 'titulo'>, objetivo = ''): string {
  const query = new URLSearchParams();
  const tema = (draft.tema || plainTitle(draft.titulo)).trim().slice(0, 300);
  if (tema) query.set('tema', tema);
  if (objetivo.trim()) query.set('objetivo', objetivo.trim().slice(0, 300));
  const qs = query.toString();
  return qs ? `/?${qs}` : '/';
}
