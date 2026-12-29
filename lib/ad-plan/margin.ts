// "Quanto posso gastar por venda": preço menos custo e comissão. Os valores são digitados na tela, não são guardados e
// não entram em prompt nem em texto público.

/** Lê "1.234,56", "1234.56" ou "R$ 99". Vazio ou ilegível é nulo. */
export function parseReais(text: string): number | null {
  const raw = text.replace(/R\$|\s/g, '');
  if (!raw) return null;
  const normal = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(raw) ? raw.replace(/\./g, '') : raw;
  return /^\d+(\.\d{1,2})?$/.test(normal) ? Number(normal) : null;
}

export const formatReais = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** O teto de anúncio por venda. Nulo sem preço e custo, ou com algum campo ilegível; comissão vazia vale zero. */
export function saleRoom(preco: string, custo: string, comissao: string): number | null {
  const p = parseReais(preco);
  const c = parseReais(custo);
  const m = comissao.trim() ? parseReais(comissao) : 0;
  return p === null || c === null || m === null ? null : Math.round((p - c - m) * 100) / 100;
}
