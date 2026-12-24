// Regras da tela Criar post: os três modos, o que um endereço traz e o que cada modo manda à sua API. Funções puras, sem
// tela nem rede.
import { BRIEFING_LIMITS } from '@/lib/agents/coordinator';
import { BRIEFING_FORMATS, type BriefingFormat } from '@/lib/agents/order-types';
import type { Briefing } from '@/lib/agents/task-types';
import { VIDEO_LIMITS } from '@/lib/video/types';

/** `post` é o padrão e não vai no endereço. */
export const MODES = ['post', 'pedir', 'roteiro'] as const;
export type Mode = (typeof MODES)[number];

export const parseMode = (value: string | null): Mode => MODES.find((m) => m === value) ?? 'post';

/** O que o dono digitou e vale para os três modos. `null` = não digitou: cada modo mostra o que tiver (ou nada). */
export interface Draft {
  tema: string | null;
  objetivo: string | null;
}

export const EMPTY_DRAFT: Draft = { tema: null, objetivo: null };

/** Limite de cada campo por modo: é o que a API de destino aceita. */
export const SUBJECT_LIMITS = { postTema: 500, pedirTema: BRIEFING_LIMITS.tema, objetivo: BRIEFING_LIMITS.objetivo } as const;

/** O endereço da tela com um parâmetro trocado (ou tirado, com `null`), sem mexer nos outros. */
export function withParams(search: string, patch: Record<string, string | null>): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  return query ? `/?${query}` : '/';
}

export const modeHref = (search: string, mode: Mode): string => withParams(search, { modo: mode === 'post' ? null : mode });

/** O post acabou de ser salvo neste dia: o endereço passa a ser o dele, sem trocar o modo que está na tela. */
export const dayHref = (search: string, date: string, slot: number): string =>
  withParams(search, { data: date, pos: String(slot), auto: null, tema: null, objetivo: null, pedido: null, formato: null });

/** Para onde as telas antigas (/pedidos e /roteiros) redirecionam, levando os parâmetros do link. */
export function redirectHref(mode: Mode, searchParams: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (key === 'modo' || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) params.append(key, v);
  }
  return modeHref(params.toString(), mode);
}

/** O que já foi lido do endereço, para aplicar cada link uma vez só (trocar de modo não repõe o texto do link). */
export interface Seen {
  content: string;
  day: string;
}

export const NOTHING_SEEN: Seen = { content: '', day: '' };

export const daySeen = (date: string, slot: number | string): string => `${date}|${slot}`;

export interface Arrival {
  mode: Mode;
  seen: Seen;
  /** O link trouxe um texto ou um dia novo: o post aberto dá lugar a um começo do zero. */
  fresh: boolean;
  /** `null` = o endereço não traz nada novo: o que está digitado fica. */
  draft: Draft | null;
  formato: BriefingFormat | '' | null;
}

/**
 * Lê o endereço que acabou de chegar. Um link com tema, objetivo ou pedido manda no que está digitado; um link para
 * outro dia do calendário volta os campos ao que o dia tem. O resto (trocar de modo, abrir um roteiro) não mexe em nada.
 */
export function readArrival(params: URLSearchParams, seen: Seen): Arrival {
  const text = (key: string, max: number) => (params.get(key) ?? '').slice(0, max) || null;
  const parts = ['tema', 'objetivo', 'pedido', 'formato'].map((k) => params.get(k) ?? '');
  const content = parts.some(Boolean) ? JSON.stringify(parts) : '';
  const data = params.get('data') ?? '';
  const day = data ? daySeen(data, params.get('pos') ?? '1') : '';

  const newContent = content !== '' && content !== seen.content;
  const newDay = day !== '' && day !== seen.day;
  const formato = params.get('formato') ?? '';

  return {
    mode: parseMode(params.get('modo')),
    seen: { content, day },
    fresh: newContent || newDay,
    draft: newContent
      ? { tema: text('tema', 300) ?? text('pedido', VIDEO_LIMITS.pedido), objetivo: text('objetivo', SUBJECT_LIMITS.objetivo) }
      : newDay
        ? EMPTY_DRAFT
        : null,
    formato: newContent ? ((BRIEFING_FORMATS as readonly string[]).includes(formato) ? (formato as BriefingFormat) : '') : null
  };
}

/** Os campos do pedido à equipe além do tema e do objetivo. */
export interface OrderExtras {
  formato: BriefingFormat | '';
  publico: string;
  prazo: string;
  observacoes: string;
}

/** O briefing da API. Só o tema digitado já vale: ele vira o objetivo, que é o campo obrigatório lá. */
export function toBriefing(tema: string, objetivo: string, extras: OrderExtras): Briefing {
  const t = tema.trim();
  const publico = extras.publico.trim();
  const prazo = extras.prazo.trim();
  const observacoes = extras.observacoes.trim();
  return {
    objetivo: objetivo.trim() || t,
    ...(t ? { tema: t } : {}),
    ...(extras.formato ? { formato: extras.formato } : {}),
    ...(publico ? { publico } : {}),
    ...(prazo ? { prazo } : {}),
    ...(observacoes ? { observacoes } : {})
  };
}

/** A frase que o Roteiro de vídeo recebe: o tema e, quando há, o objetivo. */
export function videoRequest(tema: string, objetivo: string): string {
  const t = tema.trim();
  const o = objetivo.trim();
  if (!t || !o) return t || o;
  return `${t.replace(/[.\s]+$/, '')}. Objetivo: ${o}`;
}
