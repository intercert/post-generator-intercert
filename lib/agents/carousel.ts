// O carrossel: quantos slides, o pedido ao Redator e a leitura dos slides. Puro (sem React, banco nem rede): o Redator, a
// caixa de Aprovações, o Diretor de arte e as telas usam o mesmo arquivo. Nunca confia no que veio da IA ou do banco.
import type { CarouselSlide } from '@/lib/agents/order-types';

export const MIN_SLIDES = 3;
export const MAX_SLIDES = 8;

/** Vai no fim do system prompt do Redator quando o formato pedido é carrossel. */
export const CAROUSEL_INSTRUCTION = `ESTE POST É UM CARROSSEL. No MESMO JSON, inclua também o campo "slides": uma lista de ${MIN_SLIDES} a ${MAX_SLIDES} objetos {"titulo": "...", "texto": "..."}, na ordem em que aparecem.
- O primeiro é a CAPA: título curto que faz a pessoa passar o dedo, e texto de apoio de uma linha (ou vazio).
- Os do MIOLO desenvolvem um ponto cada: título curto (até 60 caracteres) e texto curto (até 160 caracteres).
- O último é a CHAMADA FINAL: diga o que a pessoa deve fazer agora.
Os textos vão escritos dentro das imagens: sem hashtags, sem emojis e sem numeração. A legenda continua valendo para o carrossel inteiro.`;

const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Lê a lista de slides. Com menos de `MIN_SLIDES` válidos devolve vazio; com mais de `MAX_SLIDES`, mantém a chamada final. */
export function readSlides(value: unknown): CarouselSlide[] {
  const list = (Array.isArray(value) ? value : []).flatMap((raw): CarouselSlide[] => {
    const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
    const titulo = clean(r.titulo, 160);
    return titulo ? [{ titulo, texto: clean(r.texto, 300) }] : [];
  });
  if (list.length < MIN_SLIDES) return [];
  return list.length > MAX_SLIDES ? [...list.slice(0, MAX_SLIDES - 1), list[list.length - 1]] : list;
}

/** Os slides na resposta da IA (o mesmo JSON do post, com ou sem cercas de código). Vazio quando não vieram direito. */
export function parseSlides(answer: string): CarouselSlide[] {
  const start = answer.indexOf('{');
  const end = answer.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  try {
    return readSlides((JSON.parse(answer.slice(start, end + 1)) as { slides?: unknown }).slides);
  } catch {
    return [];
  }
}

/** "Capa", "Slide 3" ou "Chamada final". `ordem` começa em 1. */
export function slideLabel(ordem: number, total: number): string {
  if (ordem === 1) return 'Capa';
  return ordem === total ? 'Chamada final' : `Slide ${ordem}`;
}

/** Uma linha por slide, para o dono revisar o texto e o Revisor conferir. */
export function slideLines(slides: readonly CarouselSlide[]): string[] {
  return slides.map((s, i) => `${slideLabel(i + 1, slides.length)}: ${s.titulo.replace(/\*\*/g, '')}${s.texto ? ` — ${s.texto}` : ''}`);
}
