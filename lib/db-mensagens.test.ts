// Com o banco fora, o dono recebe texto simples; o detalhe técnico fica só no log do servidor.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '@/lib/db';

afterEach(() => vi.restoreAllMocks());

async function answer(message: string) {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const res = await handle(async () => {
    throw new Error(message);
  });
  const { error } = (await res.json()) as { error: string };
  return { status: res.status, error, log: log.mock.calls.flat().map(String).join(' ') };
}

describe('mensagens de banco fora do ar', () => {
  it('configuração incompleta não mostra variáveis ao dono', async () => {
    const r = await answer('Configuração do banco incompleta: falta DB_HOST no .env.local.');
    expect(r.status).toBe(503);
    expect(r.error).not.toMatch(/DB_|\.env|MySQL|npm/);
    expect(r.log).toContain('DB_HOST');
  });

  it('tabela faltando não mostra o comando ao dono', async () => {
    const r = await answer('ER_NO_SUCH_TABLE');
    expect(r.status).toBe(503);
    expect(r.error).toContain('atualizado');
    expect(r.error).not.toContain('npm');
    expect(r.log).toContain('npm run db:migrate');
  });
});
