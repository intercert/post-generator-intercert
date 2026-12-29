import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { crmConfig, sendToCrm, SIGNATURE_HEADER, TIMESTAMP_HEADER } from './crm';
import type { LeadView } from './lead-types';

const lead: LeadView = {
  id: 'l1', nome: 'Ana', contato: null, origem: 'link', funnelId: null, pieceId: null, estagio: 'novo', valorCentavos: null,
  notas: null, proximaAcao: null, proximaData: null, createdAt: '2026-12-20T12:00:00Z', updatedAt: '2026-12-20T12:00:00Z'
};
const config = { url: 'https://crm.example.test/hook', secret: 'segredo-de-teste' };
const at = new Date('2026-12-29T15:00:00Z');

describe('crmConfig', () => {
  it('exige as duas variáveis e HTTPS, sem repetir os valores', () => {
    expect(crmConfig({})).toMatchObject({ ok: false });
    expect(crmConfig({ CRM_WEBHOOK_URL: config.url })).toMatchObject({ ok: false, motivo: expect.stringContaining('CRM_WEBHOOK_SECRET') });
    for (const url of ['http://crm.example.test/x', 'https://a:b@crm.example.test/x', 'não é endereço']) {
      const r = crmConfig({ CRM_WEBHOOK_URL: url, CRM_WEBHOOK_SECRET: 'x' });
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r)).not.toContain('crm.example.test');
    }
    expect(crmConfig({ CRM_WEBHOOK_URL: config.url, CRM_WEBHOOK_SECRET: 's' })).toEqual({ ok: true, url: config.url, secret: 's' });
  });
});

describe('sendToCrm', () => {
  it('assina timestamp e corpo, sem seguir redirecionamento e com tempo limite', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response('ok'));
    await sendToCrm(config, lead, at, false, fetcher);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(config.url);
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const headers = init?.headers as Record<string, string>;
    const body = init?.body as string;
    expect(headers[SIGNATURE_HEADER]).toBe(`sha256=${createHmac('sha256', config.secret).update(`${headers[TIMESTAMP_HEADER]}.${body}`).digest('hex')}`);
    expect(JSON.parse(body)).toMatchObject({ versao: 1, reenvio: false, lead: { id: 'l1', nome: 'Ana' } });
  });

  it('redirecionamento, recusa e falha de rede viram erro sem o endereço nem o segredo', async () => {
    const cases: (typeof fetch)[] = [
      async () => new Response(null, { status: 302, headers: { Location: 'https://outro.example.test' } }),
      async () => new Response('erro', { status: 500 }),
      async () => {
        throw new Error(`falhou em ${config.url} com ${config.secret}`);
      }
    ];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const fetcher of cases) {
      const error = await sendToCrm(config, lead, at, false, fetcher).catch((e: Error) => e);
      expect(error).toMatchObject({ status: 502 });
      expect((error as Error).message).not.toMatch(/example|segredo/);
    }
    vi.restoreAllMocks();
  });
});
