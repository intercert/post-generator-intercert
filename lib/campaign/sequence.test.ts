import { describe, expect, it, vi } from 'vitest';
import { isRunning, newCampaign, parseCampaignRequest, REQUEST_LIMIT, runCampaign, runStep, type Campaign, type CampaignRunners } from './sequence';

type V = { pesquisa: string; estrategia: string; roteiro: string };

function setup(comPesquisa: boolean, over: Partial<CampaignRunners<V>> = {}) {
  let campaign: Campaign<V> = newCampaign<V>('vender mais', comPesquisa);
  const ordem: string[] = [];
  const runner = (id: string) => vi.fn(async (pedido: string) => (ordem.push(id), `${id}: ${pedido}`));
  const runners = { pesquisa: runner('pesquisa'), estrategia: runner('estrategia'), roteiro: runner('roteiro'), ...over };
  const current = () => campaign;
  const change = (next: Campaign<V>) => void (campaign = next);
  return { runners, current, change, ordem };
}

describe('parseCampaignRequest', () => {
  it('recusa vazio e texto longo, e junta as linhas', () => {
    expect(parseCampaignRequest('  ').ok).toBe(false);
    expect(parseCampaignRequest('a'.repeat(REQUEST_LIMIT + 1)).ok).toBe(false);
    expect(parseCampaignRequest(' vender\nmais ')).toEqual({ ok: true, pedido: 'vender mais' });
  });
});

describe('runCampaign', () => {
  it('roda as três em ordem, com o mesmo pedido', async () => {
    const t = setup(true);
    await runCampaign(t.runners, t.current, t.change);
    expect(t.ordem).toEqual(['pesquisa', 'estrategia', 'roteiro']);
    expect(t.current().steps.roteiro).toEqual({ status: 'feito', value: 'roteiro: vender mais' });
    expect(isRunning(t.current())).toBe(false);
  });

  it('não chama a pesquisa desmarcada (tem custo)', async () => {
    const t = setup(false);
    await runCampaign(t.runners, t.current, t.change);
    expect(t.runners.pesquisa).not.toHaveBeenCalled();
    expect(t.current().steps.pesquisa).toEqual({ status: 'pulado' });
  });

  it('a falha de uma etapa não derruba as outras, e só ela é repetida', async () => {
    const estrategia = vi.fn<(p: string) => Promise<string>>().mockRejectedValueOnce(new Error('teto de gasto')).mockResolvedValue('ok');
    const t = setup(true, { estrategia });
    await runCampaign(t.runners, t.current, t.change);
    expect(t.current().steps.estrategia).toEqual({ status: 'erro', message: 'teto de gasto' });
    expect(t.current().steps.roteiro.status).toBe('feito');

    await runStep('estrategia', t.runners, t.current, t.change);
    expect(t.current().steps.estrategia).toEqual({ status: 'feito', value: 'ok' });
    expect(t.runners.pesquisa).toHaveBeenCalledTimes(1);
    expect(t.runners.roteiro).toHaveBeenCalledTimes(1);
  });
});

describe('o que uma etapa passa para a outra', () => {
  it('a estratégia e o roteiro recebem a pesquisa já feita', async () => {
    const vistos: unknown[] = [];
    const t = setup(true, {
      estrategia: async (_, anteriores) => (vistos.push(anteriores.pesquisa), 'e'),
      roteiro: async (_, anteriores) => (vistos.push(anteriores.pesquisa), 'r')
    });
    await runCampaign(t.runners, t.current, t.change);
    const feita = { status: 'feito', value: 'pesquisa: vender mais' };
    expect(vistos).toEqual([feita, feita]);
  });
});
