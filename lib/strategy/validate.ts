// Confere o JSON que a IA devolveu. Devolve o plano pronto, ou nulo se qualquer coisa estiver fora do contrato.
import type { Brand } from '@/lib/brand';
import { inventsData, inventsDiscount, sourcesOf, type Sources } from '@/lib/strategy/guard';
import { NAME_MAX, TITLE_MAX, oneLine } from '@/lib/strategy/text';
import { LAYER_KINDS, STRATEGY_LIMITS, type StrategyBrief, type StrategyLayer, type StrategyPlan } from '@/lib/strategy/types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

class Invalid extends Error {}
const no = (): never => {
  throw new Invalid();
};

interface FieldOptions {
  max?: number;
  /** Texto que vai ao público: não pode anunciar desconto que não existe. */
  publicText?: boolean;
  budget?: boolean;
  /** Mantém as quebras de linha (mensagens prontas). */
  multiline?: boolean;
}

function reader(sources: Sources) {
  const field = (value: unknown, o: FieldOptions = {}): string => {
    if (typeof value !== 'string') return no();
    const t = o.multiline ? value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim() : oneLine(value);
    if (!t || t.length > (o.max ?? STRATEGY_LIMITS.texto)) return no();
    if (inventsData(t, sources, { budget: o.budget }) || (o.publicText && inventsDiscount(t, sources))) return no();
    return t;
  };
  /** Lista opcional (ausente vale vazia), com o máximo de itens do contrato. */
  const list = <T>(value: unknown, item: (v: unknown) => T): T[] => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > STRATEGY_LIMITS.itens) return no();
    return value.map(item);
  };
  const obj = (value: unknown): Record<string, unknown> => (isObj(value) ? value : no());
  return { field, list, obj };
}

function layerOf(raw: unknown, { field, list, obj }: ReturnType<typeof reader>): StrategyLayer {
  const r = obj(raw);
  if (!(LAYER_KINDS as readonly unknown[]).includes(r.tipo)) no();
  const tipo = r.tipo as StrategyLayer['tipo'];

  let anuncio: StrategyLayer['anuncio'];
  if (r.anuncio !== undefined && r.anuncio !== null) {
    const a = obj(r.anuncio);
    const verba = field(a.verba, { budget: true, max: STRATEGY_LIMITS.texto - 12 });
    anuncio = {
      conteudo: field(a.conteudo, { publicText: true }),
      legenda: field(a.legenda, { publicText: true, multiline: true }),
      publico: field(a.publico),
      verba: /estimativa/i.test(verba) ? verba : `Estimativa: ${verba}`
    };
  } else if (tipo === 'anuncio') no();

  const entregas = list(r.entregas, (v) => field(v));
  if (entregas.length === 0) no();

  return {
    tipo,
    nome: field(r.nome, { max: NAME_MAX }),
    publico: field(r.publico),
    canal: field(r.canal),
    acao: field(r.acao),
    entregas,
    avanca: field(r.avanca),
    metrica: field(r.metrica),
    ...(anuncio ? { anuncio } : {}),
    mensagens: list(r.mensagens, (v) => {
      const m = obj(v);
      return { titulo: field(m.titulo), texto: field(m.texto, { publicText: true, multiline: true }) };
    }),
    objecoes: list(r.objecoes, (v) => {
      const o = obj(v);
      return { objecao: field(o.objecao), resposta: field(o.resposta, { publicText: true }) };
    }),
    formulario: tipo === 'captura' ? list(r.formulario, (v) => field(v)) : []
  };
}

export function validateAiPlan(raw: unknown, brief: StrategyBrief, brand: Brand, ficha = ''): StrategyPlan | null {
  const read = reader(sourcesOf(brief, brand, ficha));
  try {
    const r = read.obj(raw);
    const { camadasMin, camadasMax } = STRATEGY_LIMITS;
    const layers = r.camadas;
    if (!Array.isArray(layers) || layers.length < camadasMin || layers.length > camadasMax) return null;
    const camadas = layers.map((l) => layerOf(l, read));
    if (new Set(camadas.map((c) => c.nome.toLowerCase())).size !== camadas.length) return null;
    return {
      titulo: read.field(r.titulo, { max: TITLE_MAX }),
      resumo: read.field(r.resumo),
      prioridade: read.field(r.prioridade),
      metricaChave: read.field(r.metricaChave),
      camadas,
      avisos: read.list(r.avisos, (v) => read.field(v))
    };
  } catch (error) {
    if (error instanceof Invalid) return null;
    throw error;
  }
}
