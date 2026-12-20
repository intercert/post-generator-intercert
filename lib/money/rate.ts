// Cotação do dólar para mostrar os custos em reais. Os custos são guardados em US$ (é assim que as IAs cobram); só a tela
// converte. Sem cotação (no servidor, nos testes ou com o Banco Central fora do ar), o valor continua em US$.

export interface UsdRate {
  /** Reais por dólar (PTAX de venda). */
  valor: number;
  /** Dia da cotação, "dd/mm/aaaa". */
  data: string;
}

let current: UsdRate | null = null;
const listeners = new Set<() => void>();

export const getUsdRate = (): UsdRate | null => current;

export function setUsdRate(rate: UsdRate | null): void {
  current = rate;
  listeners.forEach((listener) => listener());
}

export function subscribeUsdRate(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Lê a resposta da série 1 do SGS do Banco Central; null quando não dá para confiar no que veio. */
export function parsePtax(raw: unknown): UsdRate | null {
  const item = Array.isArray(raw) ? (raw[raw.length - 1] as { data?: unknown; valor?: unknown } | undefined) : undefined;
  const valor = Number(item?.valor);
  if (typeof item?.data !== 'string' || !Number.isFinite(valor) || valor <= 0) return null;
  return { valor, data: item.data };
}

/** Troca os "US$ 0,04" de um texto pronto do servidor pelo valor em reais. */
export function usdTextToBrl(text: string, rate: UsdRate | null = current): string {
  if (!rate) return text;
  return text.replace(/US\$\s?(\d+(?:\.\d{3})*(?:,\d+)?)/g, (_, amount: string) => {
    const usd = Number(amount.replace(/\./g, '').replace(',', '.'));
    return `R$ ${(usd * rate.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  });
}
