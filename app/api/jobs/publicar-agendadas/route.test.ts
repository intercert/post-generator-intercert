// Rota do job de agendadas, com o banco simulado: prova que sem o segredo nada é consultado nem publicado, e que a
// resposta traz só contagens. Sem rede, sem banco e sem chave de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 2).toString('base64');
  process.env.PUBLIC_BASE_URL = 'https://painel.exemplo.com.br';
  process.env.JOBS_SECRET = 'segredo-do-job-de-teste';
  const queries = { due: 0, stuck: 0 };
  const prisma = {
    publication: {
      findMany: async ({ where }: { where: { estado: string } }) => {
        if (where.estado === 'agendada') queries.due++;
        else queries.stuck++;
        return [];
      }
    }
  };
  return { queries, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));

import { POST } from '@/app/api/jobs/publicar-agendadas/route';

const call = (authorization?: string) =>
  POST(new Request('http://localhost/api/jobs/publicar-agendadas', { method: 'POST', headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  h.queries.due = 0;
  h.queries.stuck = 0;
  process.env.JOBS_SECRET = 'segredo-do-job-de-teste';
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/jobs/publicar-agendadas (E02-REQ-14)', () => {
  it('sem o segredo: 401 e o banco de publicações nem é consultado', async () => {
    for (const header of [undefined, 'Bearer errado', 'segredo-do-job-de-teste']) {
      const res = await call(header);
      expect(res.status, String(header)).toBe(401);
      expect(await res.json()).toEqual({ error: 'Não autorizado.' });
    }
    expect(h.queries).toEqual({ due: 0, stuck: 0 });
  });

  it('JOBS_SECRET não configurado: 503 explicando, e nada é consultado', async () => {
    delete process.env.JOBS_SECRET;
    const res = await call('Bearer qualquer');
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('JOBS_SECRET');
    expect(h.queries).toEqual({ due: 0, stuck: 0 });
  });

  it('com o segredo certo: roda a rodada e responde só com contagens', async () => {
    const res = await call('Bearer segredo-do-job-de-teste');
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ ok: true, publicadas: 0, falhas: 0, adiadas: 0, fechadas: 0, aguardando: 0 });
    expect(text).not.toContain('segredo-do-job-de-teste');
    expect(h.queries).toEqual({ due: 1, stuck: 1 });
  });
});
