// Confere o relatório que a IA organizou. Item ruim é descartado; número de fonte que não existe sai; site só vale se o
// endereço apareceu na busca ou foi informado pelo dono; preço só vale com fonte e se o valor está no que foi apurado.
import { hostOf, stripLinks } from '@/lib/research/sources';
import { IDEA_KINDS, RESEARCH_LIMITS, type Competitor, type Keyword, type ResearchIdea, type ResearchPoint, type ResearchReport, type ResearchRequest, type ResearchSource } from '@/lib/research/types';
import { clip, TITLE_MAX } from '@/lib/strategy/text';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number = RESEARCH_LIMITS.texto): string =>
  typeof v === 'string' ? clip(stripLinks(v).replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, ''), max) : '';
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const take = <T>(items: (T | null)[]): T[] => items.filter((x): x is T => x !== null).slice(0, RESEARCH_LIMITS.itens);

const DOMAIN = /^(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#]\S*)?$/i;
const domainOf = (value: string): string => DOMAIN.exec(value.trim())?.[1]?.toLowerCase() ?? '';
const NUMBER = /\d+(?:[.,]\d+)*/g;

/** Os domínios em que dá para confiar: os das fontes (o Gemini põe o domínio no título) e os que o dono escreveu. */
function knownHosts(sources: ResearchSource[], request: ResearchRequest): Set<string> {
  const written = [...sources.map((s) => s.titulo), ...(request.concorrentes ?? '').split(/[\s,;]+/)];
  return new Set([...sources.map((s) => hostOf(s.url)), ...written.map(domainOf)].filter(Boolean));
}

export function validateReport(raw: unknown, request: ResearchRequest, research: string, sources: ResearchSource[]): ResearchReport | null {
  if (!isObj(raw)) return null;
  const known = new Set(sources.map((s) => s.n));
  const hosts = knownHosts(sources, request);
  const lower = research.toLowerCase();
  const amountsFound = new Set(research.match(NUMBER) ?? []);

  const refs = (v: unknown): number[] => [...new Set(list(v).map(Number).filter((n) => known.has(n)))];
  const point = (v: unknown): ResearchPoint | null => {
    if (!isObj(v)) return null;
    const t = text(v.texto);
    return t ? { texto: t, fontes: refs(v.fontes) } : null;
  };
  const competitor = (v: unknown): Competitor | null => {
    if (!isObj(v)) return null;
    const nome = text(v.nome, 120);
    // Concorrente que não aparece no que foi apurado é invenção
    if (!nome || !lower.includes(nome.toLowerCase())) return null;
    const fontes = refs(v.fontes);
    const host = typeof v.site === 'string' ? domainOf(v.site) : '';
    const preco = text(v.preco, 200);
    const amounts = preco.match(NUMBER) ?? [];
    const published = fontes.length > 0 && amounts.length > 0 && amounts.every((a) => amountsFound.has(a));
    return {
      nome,
      ...(host && hosts.has(host) ? { site: `https://${host}` } : {}),
      oferta: text(v.oferta),
      ...(published ? { preco } : {}),
      fortes: take(list(v.fortes).map((x) => text(x) || null)),
      fracos: take(list(v.fracos).map((x) => text(x) || null)),
      divulgacao: text(v.divulgacao),
      fontes
    };
  };
  const idea = (v: unknown): ResearchIdea | null => {
    if (!isObj(v)) return null;
    const titulo = text(v.titulo, 160);
    if (!titulo) return null;
    const tipo = (IDEA_KINDS as readonly unknown[]).includes(v.tipo) ? (v.tipo as ResearchIdea['tipo']) : 'conteudo';
    return { tipo, titulo, descricao: text(v.descricao, 500), objetivo: text(v.objetivo, 200) };
  };

  const keyword = (v: unknown): Keyword | null => {
    if (!isObj(v)) return null;
    const termo = text(v.termo, 100);
    return termo ? { termo, intencao: text(v.intencao, 200), uso: text(v.uso, 300), fontes: refs(v.fontes) } : null;
  };

  const resumo = text(raw.resumo);
  if (!resumo) return null;
  return {
    titulo: text(raw.titulo, TITLE_MAX) || clip(request.pergunta, TITLE_MAX),
    resumo,
    panorama: take(list(raw.panorama).map(point)),
    concorrentes: take(list(raw.concorrentes).map(competitor)),
    oportunidades: take(list(raw.oportunidades).map(point)),
    ameacas: take(list(raw.ameacas).map(point)),
    palavrasChave: list(raw.palavrasChave).map(keyword).filter((k): k is Keyword => k !== null).slice(0, 15),
    ideias: take(list(raw.ideias).map(idea)),
    fontes: sources,
    avisos: take(list(raw.avisos).map((x) => text(x) || null))
  };
}
