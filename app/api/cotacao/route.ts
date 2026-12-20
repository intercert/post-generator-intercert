import { NextResponse, connection } from 'next/server';
import { parsePtax, type UsdRate } from '@/lib/money/rate';

// Cotação do dólar (PTAX de venda, série 1 do SGS do Banco Central), guardada por 12 horas. Se o Banco Central falhar, vale
// a última obtida; sem nenhuma, a tela mostra os valores em dólar.
const SOURCE = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json';
const TTL_MS = 12 * 60 * 60 * 1000;

let cache: { rate: UsdRate; at: number } | null = null;

export async function GET() {
  await connection();
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      const res = await fetch(SOURCE, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      const rate = res.ok ? parsePtax(await res.json()) : null;
      if (rate) cache = { rate, at: Date.now() };
    } catch (error) {
      console.warn('Cotação do dólar indisponível:', error instanceof Error ? error.name : 'erro desconhecido');
    }
  }
  return NextResponse.json({ cotacao: cache?.rate ?? null });
}
