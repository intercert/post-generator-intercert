// Fontes da busca: só endereços http/https vindos dos metadados do provedor, sem repetir, numerados na ordem em que
// aparecem. Sem rede.
import { RESEARCH_LIMITS, type ResearchSource } from '@/lib/research/types';
import { clip, oneLine } from '@/lib/strategy/text';

/** O endereço normalizado, ou nulo se não for http/https (ou trouxer usuário e senha). */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value.trim());
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
};

export function sourceCollector() {
  const list: ResearchSource[] = [];
  const byUrl = new Map<string, number>();
  return {
    list,
    /** Guarda a fonte e devolve o número dela; nulo quando o endereço não serve ou a lista encheu. */
    add(url: unknown, title?: unknown): number | null {
      const href = safeUrl(url);
      if (!href) return null;
      const known = byUrl.get(href);
      if (known) return known;
      if (list.length >= RESEARCH_LIMITS.fontes) return null;
      const n = list.length + 1;
      const titulo = typeof title === 'string' ? oneLine(title) : '';
      list.push({ n, url: href, titulo: clip(titulo || hostOf(href), 200) });
      byUrl.set(href, n);
      return n;
    }
  };
}

/** Tira os links que o próprio modelo escreveu (os links confiáveis são os das fontes). */
export function stripLinks(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\((?:https?:\/\/|www\.)[^)]*\)/gi, '$1')
    .replace(/(?:https?:\/\/|www\.)[^\s)\]"'<>]+/gi, '')
    .replace(/\(\s*\)/g, '');
}

/** As marcas [n] que o app põe depois dos trechos citados. */
export const markers = (ns: (number | null)[]): string => [...new Set(ns.filter((n): n is number => n !== null))].map((n) => ` [${n}]`).join('');
