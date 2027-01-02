// Confere o plano que a IA devolveu. Item que cita preço, percentual ou link que ninguém informou perde o valor e vira
// "A definir", para o dono preencher.
import { safeUrl, stripLinks } from '@/lib/research/sources';
import type { ResearchSource } from '@/lib/research/types';
import { clip, oneLine } from '@/lib/strategy/text';
import { AD_FIELDS, AD_LIMITS, AD_NETWORKS, DIVISION_ID, type AdChannel, type AdItem, type AdNetwork, type AdPlan } from './types';

const KIT_FIELDS = [
  ['persona', 'Para quem'],
  ['dor', 'Dor ou desejo'],
  ['diferencial', 'Diferencial'],
  ['titulo', 'Título'],
  ['texto', 'Texto'],
  ['chamada', 'Botão'],
  ['arte', 'Arte ou vídeo']
] as const;

export const UNKNOWN_VALUE = 'A definir: preencha em "Mudar".';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isObj) : []);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? clip(oneLine(stripLinks(v).replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, '')), max) : '');

const NUMBER = /\d+(?:[.,]\d+)*/g;
const MONEY = /R\$\s*\d+(?:[.,]\d+)*/gi;
const PERCENT = /\d+(?:[.,]\d+)*\s*(?:%|por cento)/gi;
const LINK = /(?:https?:\/\/|www\.)\S+/i;

/** Valor em reais só é livre no item de verba; fora dele (e percentuais sempre) precisa ter sido informado. */
function invents(raw: string, known: string, budget: boolean): boolean {
  const numbers = new Set(known.match(NUMBER) ?? []);
  const claims = [...(raw.match(PERCENT) ?? []), ...(budget ? [] : (raw.match(MONEY) ?? []))];
  if (claims.some((c) => !(c.match(NUMBER) ?? []).every((n) => numbers.has(n)))) return true;
  const link = LINK.exec(raw)?.[0];
  return Boolean(link && !known.includes(link.replace(/[).,;]+$/, '')));
}

export function validateAdPlan(raw: unknown, sources: ResearchSource[], known: string): AdPlan | null {
  if (!isObj(raw)) return null;
  const numbers = new Set(sources.map((s) => s.n));

  const canais: AdChannel[] = [];
  for (const c of list(raw.canais)) {
    const rede = c.rede as AdNetwork;
    if (!AD_NETWORKS.includes(rede) || canais.some((x) => x.rede === rede)) continue;
    canais.push({ rede, principal: c.principal === true, motivo: text(c.motivo, AD_LIMITS.motivo) });
  }
  if (canais.length === 0) return null;

  const given = list(raw.itens);
  const item = (id: string, rede: AdItem['rede'], titulo: string, source: Record<string, unknown> | undefined, budget: boolean): AdItem => {
    const original = typeof source?.valor === 'string' ? source.valor : '';
    const valor = text(original, AD_LIMITS.valor);
    const bad = !valor || invents(original, known, budget);
    const motivo = typeof source?.motivo === 'string' && !invents(source.motivo, known, budget) ? text(source.motivo, AD_LIMITS.motivo) : '';
    return { id, rede, titulo, valor: bad ? UNKNOWN_VALUE : valor, motivo: motivo || 'Sem motivo informado pela IA.', aprovado: false };
  };

  const itens: AdItem[] = [];
  if (canais.length > 1) itens.push(item(DIVISION_ID, 'geral', 'Divisão da verba entre as redes', isObj(raw.divisao) ? raw.divisao : undefined, true));
  for (const { rede } of canais) {
    const own = AD_FIELDS[rede].map((f) => item(`${rede}.${f.chave}`, rede, f.titulo, given.find((i) => i.rede === rede && i.chave === f.chave), f.chave === 'verba'));
    // Quase nada preenchido não é um plano
    if (own.filter((i) => i.valor !== UNKNOWN_VALUE).length < 4) return null;
    itens.push(...own);
  }

  // Os anúncios prontos: o que citar dado não informado sai inteiro
  list(raw.kit)
    .slice(0, AD_LIMITS.kit)
    .flatMap((k) => {
      const fields = KIT_FIELDS.map(([key, label]) => [label, typeof k[key] === 'string' ? (k[key] as string) : ''] as const);
      if (fields.some(([, v]) => !v.trim() || invents(v, known, false))) return [];
      return [{ valor: fields.map(([label, v]) => `${label}: ${text(v, 280)}`).join('\n'), motivo: text(k.motivo, AD_LIMITS.motivo) }];
    })
    .forEach((ad, i) => itens.push({ id: `kit.${i + 1}`, rede: 'geral', titulo: `Anúncio ${i + 1}`, valor: ad.valor, motivo: ad.motivo && !invents(ad.motivo, known, false) ? ad.motivo : 'Sem motivo informado pela IA.', aprovado: false }));

  const momento = list(raw.momento)
    .map((m) => ({ texto: text(m.texto, AD_LIMITS.motivo), fontes: (Array.isArray(m.fontes) ? m.fontes : []).map(Number).filter((n) => numbers.has(n)) }))
    .filter((m) => m.texto)
    .slice(0, AD_LIMITS.momento);

  return {
    momento,
    fontes: sources.filter((s) => safeUrl(s.url)),
    canais: canais.sort((a, b) => Number(b.principal) - Number(a.principal)),
    itens,
    avisos: (Array.isArray(raw.avisos) ? raw.avisos : []).map((a) => text(a, AD_LIMITS.motivo)).filter(Boolean).slice(0, 8)
  };
}
