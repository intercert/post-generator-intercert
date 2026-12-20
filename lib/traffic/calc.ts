// Calculadora do tráfego pago: só contas, sem IA. As taxas são SUPOSIÇÕES que o dono pode editar.

export interface Assumptions {
  /** Custo por clique, em reais. */
  cpc: number;
  /** % dos cliques que viram contato. */
  taxaContato: number;
  /** % dos contatos que compram. */
  taxaVenda: number;
}

/** Ponto de partida, não é dado de mercado nem promessa. */
export const DEFAULT_ASSUMPTIONS: Assumptions = { cpc: 1.5, taxaContato: 8, taxaVenda: 10 };

export interface Estimate {
  verbaDiaria: number;
  cliques: number;
  contatos: number;
  vendas: number;
  receita: number;
  /** O que sobra de cada venda: preço × margem, ou o preço inteiro sem margem informada. */
  ganhoPorVenda: number;
  vendasParaSePagar: number;
  /** Ganho das vendas estimadas menos a verba. */
  retorno: number;
}

/** "1.500,50", "1500.5" ou "R$ 1.500" viram número; o que não for número positivo vira null. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string') return null;
  let s = value.replace(/R\$|%|\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

/** Nulo quando algum número não serve (zero, negativo ou taxa acima de 100%). */
export function estimate(input: { verba: number; preco: number; margem?: number }, a: Assumptions): Estimate | null {
  const { verba, preco, margem } = input;
  const positive = [verba, preco, a.cpc, a.taxaContato, a.taxaVenda, margem ?? 100].every((n) => Number.isFinite(n) && n > 0);
  if (!positive || a.taxaContato > 100 || a.taxaVenda > 100 || (margem ?? 100) > 100) return null;
  const cliques = verba / a.cpc;
  const contatos = (cliques * a.taxaContato) / 100;
  const vendas = (contatos * a.taxaVenda) / 100;
  const ganhoPorVenda = (preco * (margem ?? 100)) / 100;
  return {
    verbaDiaria: verba / 30,
    cliques,
    contatos,
    vendas,
    receita: vendas * preco,
    ganhoPorVenda,
    // A folga evita que 10,000000000001 vire 11
    vendasParaSePagar: Math.ceil(verba / ganhoPorVenda - 1e-9),
    retorno: vendas * ganhoPorVenda - verba
  };
}

export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
export const amount = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** As linhas da calculadora, para a tela e para o .txt. */
export function estimateRows(e: Estimate, margem?: number): [string, string][] {
  return [
    ['Verba por dia', reais(e.verbaDiaria)],
    ['Cliques estimados por mês', amount(e.cliques)],
    ['Contatos estimados por mês', amount(e.contatos)],
    ['Vendas estimadas por mês', amount(e.vendas)],
    ['Faturamento estimado', reais(e.receita)],
    ['Vendas necessárias para se pagar', String(e.vendasParaSePagar)],
    [margem ? 'Retorno estimado (lucro menos a verba)' : 'Retorno estimado (faturamento menos a verba, sem custos)', reais(e.retorno)]
  ];
}
