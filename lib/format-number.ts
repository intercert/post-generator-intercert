// Números do painel em português: "4.612", "14,8 mil", "+12%". Funções puras.

const INT = new Intl.NumberFormat('pt-BR');
const ONE_DECIMAL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Inteiro com ponto de milhar: 3940 vira "3.940". */
export function formatInt(n: number): string {
  return INT.format(Math.round(n));
}

/** Abreviado para cartões estreitos: 14800 vira "14,8 mil" e 1240 continua "1.240". A partir de 5 mil vira "mil". */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${ONE_DECIMAL.format(n / 1_000_000).replace(',0', '')} mi`;
  if (abs >= 5_000) return `${ONE_DECIMAL.format(n / 1_000).replace(',0', '')} mil`;
  return formatInt(n);
}

/** Variação com sinal: 12 vira "+12%", -4 vira "-4%" (hífen simples, para ler bem em fonte mono). */
export function formatDelta(percent: number): string {
  const rounded = Math.round(percent);
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

/** Porcentagem com uma casa: 34.1 vira "34,1%". */
export function formatPercent(value: number): string {
  return `${ONE_DECIMAL.format(value)}%`;
}
