// Rotas do retorno e do envio ao CRM, com o repositório em memória e o fetch de mentira (sem banco, rede nem chave).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryLeadRepo } from '@/lib/leads/lead-repo';
import type { LeadView } from '@/lib/leads/lead-types';

const h = vi.hoisted(() => ({ state: { ws: 'ws-a', repo: null as unknown as ReturnType<typeof import('@/lib/leads/lead-repo').memoryLeadRepo> } }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.state.ws }));
vi.mock('@/lib/leads/lead-repo', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/leads/lead-repo')>()), prismaLeadRepo: async () => h.state.repo }));

import { POST as SEND } from '@/app/api/leads/[id]/crm/route';
import { POST as DONE } from '@/app/api/leads/[id]/retorno/route';
import { GET as COUNT } from '@/app/api/leads/retorno/route';

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const send = async (id: string, body: unknown = {}) => {
  const res = await SEND(new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }), ctx(id));
  return { status: res.status, json: (await res.json()) as { error?: string; lead?: LeadView } };
};
const fetcher = vi.fn<typeof fetch>();
let id: string;

beforeEach(async () => {
  h.state.ws = 'ws-a';
  h.state.repo = memoryLeadRepo(() => new Date('2026-12-01T12:00:00Z'));
  id = (await h.state.repo.create('ws-a', { nome: 'Ana', origem: 'manual', proximaAcao: 'Ligar', proximaData: '2026-12-02' })).id;
  fetcher.mockReset().mockImplementation(async () => new Response('ok'));
  vi.stubGlobal('fetch', fetcher);
  vi.stubEnv('CRM_WEBHOOK_URL', 'https://crm.example.test/hook');
  vi.stubEnv('CRM_WEBHOOK_SECRET', 'segredo-de-teste');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/leads/[id]/crm', () => {
  it('sem configuração explica o que falta e não envia', async () => {
    vi.stubEnv('CRM_WEBHOOK_URL', '');
    const r = await send(id);
    expect(r.status).toBe(503);
    expect(r.json.error).toContain('CRM_WEBHOOK_URL');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('envia uma vez; repetir exige confirmação', async () => {
    expect((await send(id)).json.lead?.crmEnviadoEm).toBeTruthy();
    expect((await send(id)).status).toBe(409);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((await send(id, { reenviar: true })).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('falha do CRM não marca como enviado; lead de outra empresa é 404', async () => {
    fetcher.mockImplementation(async () => new Response(null, { status: 500 }));
    expect((await send(id)).status).toBe(502);
    expect(h.state.repo.dump()[0]!.crmEnviadoEm).toBeNull();
    h.state.ws = 'ws-b';
    expect((await send(id)).status).toBe(404);
  });
});

describe('retorno', () => {
  const count = async () => ((await (await COUNT()).json()) as { total: number }).total;

  it('o sino conta o atrasado e deixa de contar quando o retorno é feito', async () => {
    expect(await count()).toBe(1);
    const res = await DONE(new Request('http://localhost', { method: 'POST' }), ctx(id));
    expect(res.status).toBe(200);
    expect(h.state.repo.dump()[0]).toMatchObject({ proximaAcao: null, proximaData: null, estagio: 'novo' });
    expect(h.state.repo.dump()[0]!.retornoEm).toBeTruthy();
    h.state.repo = memoryLeadRepo();
    expect(await count()).toBe(0);
  });
});
