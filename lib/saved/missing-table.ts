// A migração pode ainda não ter rodado no servidor: sem a tabela, a tela segue funcionando, só não salva.

const MARKS = /\bP2021\b|\bP2022\b|ER_NO_SUCH_TABLE|\b1146\b|table .* does(n't| not) exist/i;

export function isMissingTable(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 6; depth++) {
    const e = current as { message?: unknown; code?: unknown; errno?: unknown; cause?: unknown };
    if ([e.message, e.code, e.errno].some((v) => (typeof v === 'string' || typeof v === 'number') && MARKS.test(String(v)))) return true;
    current = e.cause;
  }
  return false;
}

/** Roda a consulta; só a falta da tabela vira `fallback`. Qualquer outro erro segue. */
export async function orMissing<T, F>(run: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await run();
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    console.warn('Tabela dos salvos ausente: rode "npm run db:migrate" no servidor.');
    return fallback;
  }
}
