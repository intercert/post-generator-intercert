// Rotas dos salvos com os repositórios em memória: sem banco, sem rede e sem chave.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ ws: 'ws-a', semTabela: false, repos: {} as Record<string, unknown> }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.ws }));
vi.mock('@/lib/ai/complete', () => ({ completeText: async () => ({ text: '{}', provider: 'gemini', model: 'm' }) }));
vi.mock('@/lib/traffic/server', async () => {
  const { DEFAULT_BRAND } = await import('@/lib/brand');
  return { trafficProvider: () => 'gemini', loadTrafficContext: async () => ({ brand: DEFAULT_BRAND, memoria: '' }) };
});
vi.mock('@/lib/saved/server', () => {
  const repo = (name: string) => () => {
    if (h.semTabela) throw Object.assign(new Error('The table `x` does not exist'), { code: 'P2021' });
    return h.repos[name];
  };
  return { trafficRepo: repo('traffic'), campaignRepo: repo('campaign'), artRepo: repo('art'), strategyRepo: () => h.repos.strategy, researchRepo: () => h.repos.research, videoRepo: () => h.repos.video };
});

import { GET as getImage, PATCH as chooseArt } from '@/app/api/artes/[id]/route';
import { DELETE as deleteArts, GET as listArts, POST as postArt } from '@/app/api/artes/route';
import { DELETE as deleteCampaign, GET as getCampaign, PATCH as linkCampaign } from '@/app/api/campanhas/[id]/route';
import { GET as listCampaigns, POST as postCampaign } from '@/app/api/campanhas/route';
import { POST as postTraffic } from '@/app/api/trafego/route';
import { DELETE as deleteTraffic, GET as getTraffic } from '@/app/api/trafego/salvos/[id]/route';
import { GET as listTraffic } from '@/app/api/trafego/salvos/route';
import { memoryResearchRepo } from '@/lib/research/repo';
import { memoryStrategyRepo } from '@/lib/strategy/repo';
import { memoryArtRepo } from './art-repo';
import { memoryCampaignRepo } from './campaign-repo';
import { memoryTrafficRepo } from './traffic-repo';

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (url = 'http://localhost/x', init?: RequestInit) => new Request(url, init);
const json = (body: unknown) => req('http://localhost/x', { method: 'POST', body: JSON.stringify(body) });
const plan = { anunciar: 'certificado', verba: '600', preco: '150', regiao: 'Campinas', taxas: { cpc: '2,00', taxaContato: '5', taxaVenda: '10' } };
const strategy = () =>
  (h.repos.strategy as ReturnType<typeof memoryStrategyRepo>).create('ws-a', {
    briefing: { intencao: 'vender' },
    origem: 'ia',
    plan: { titulo: 'Plano', resumo: '', prioridade: '', metricaChave: '', camadas: [], avisos: [] }
  });

beforeEach(() => {
  h.ws = 'ws-a';
  h.semTabela = false;
  h.repos = { traffic: memoryTrafficRepo(), campaign: memoryCampaignRepo(), art: memoryArtRepo(), strategy: memoryStrategyRepo(), research: memoryResearchRepo(), video: { find: async () => null } };
});

describe('planos de tráfego salvos', () => {
  const create = async () => JSON.parse(await (await postTraffic(json(plan))).text());

  it('salva ao gerar, lista, reabre e exclui, isolado por empresa', async () => {
    const { id } = await create();
    expect((await (await listTraffic()).json()).planos).toEqual([expect.objectContaining({ id, titulo: 'certificado' })]);
    expect((await (await getTraffic(req(), ctx(id))).json()).plano).toMatchObject({ brief: { verba: 600 }, taxas: { cpc: '2,00' } });
    h.ws = 'ws-b';
    expect((await (await listTraffic()).json()).planos).toEqual([]);
    expect((await getTraffic(req(), ctx(id))).status).toBe(404);
    expect((await deleteTraffic(req(), ctx(id))).status).toBe(404);
    h.ws = 'ws-a';
    expect((await deleteTraffic(req(), ctx(id))).status).toBe(200);
  });

  it('sem a tabela o plano sai do mesmo jeito', async () => {
    h.semTabela = true;
    const body = await create();
    expect(body.plano).toBeDefined();
    expect(body.id).toBeUndefined();
    expect(await (await listTraffic()).json()).toEqual({ planos: [], disponivel: false });
  });
});

describe('campanhas salvas', () => {
  it('cria, liga os resultados, reabre e exclui, isolado por empresa', async () => {
    const { id } = await (await postCampaign(json({ pedido: 'vender mais', comPesquisa: false }))).json();
    const { id: estrategiaId } = await strategy();
    expect((await linkCampaign(json({ estrategiaId, roteiroId: 'apagado' }), ctx(id))).status).toBe(200);
    const opened = await (await getCampaign(req(), ctx(id))).json();
    expect(opened).toMatchObject({ estrategia: { titulo: 'Plano' }, pesquisa: null, roteiro: null, campanha: { roteiroId: 'apagado' } });
    h.ws = 'ws-b';
    expect((await (await listCampaigns()).json()).campanhas).toEqual([]);
    expect((await getCampaign(req(), ctx(id))).status).toBe(404);
    expect((await linkCampaign(json({ roteiroId: 'x' }), ctx(id))).status).toBe(404);
    expect((await deleteCampaign(req(), ctx(id))).status).toBe(404);
    h.ws = 'ws-a';
    expect((await deleteCampaign(req(), ctx(id))).status).toBe(200);
  });

  it('sem a tabela responde que não salvou', async () => {
    h.semTabela = true;
    expect(await (await postCampaign(json({ pedido: 'x' }))).json()).toEqual({ salvo: false });
    expect(await (await listCampaigns()).json()).toEqual({ campanhas: [], disponivel: false });
  });
});

describe('artes salvas', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]);
  const save = (estrategiaId: string, versao: number, extra: Record<string, string> = {}, bytes = PNG) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ estrategiaId, camada: '1', versao: String(versao), titulo: 'T', legenda: 'L', fileName: 'a.png', ...extra })) form.append(k, v);
    form.append('image', new File([bytes], 'a.png'));
    return postArt(req('http://localhost/api/artes', { method: 'POST', body: form }));
  };
  const url = (id: string) => `http://localhost/api/artes?estrategiaId=${id}&camada=1`;
  const list = async (id: string) => (await (await listArts(req(url(id)))).json()).artes;

  it('salva, escolhe, mostra a imagem, substitui e exclui, isolado por empresa', async () => {
    const { id: est } = await strategy();
    await save(est, 0);
    const { id } = await (await save(est, 1)).json();
    expect((await chooseArt(req(), ctx(id))).status).toBe(200);
    expect((await list(est)).map((a: { escolhida: boolean }) => a.escolhida)).toEqual([false, true]);
    const image = await getImage(req(), ctx(id));
    expect(image.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG);

    h.ws = 'ws-b';
    expect(await list(est)).toEqual([]);
    expect((await getImage(req(), ctx(id))).status).toBe(404);
    expect((await chooseArt(req(), ctx(id))).status).toBe(404);
    expect((await save(est, 0)).status).toBe(404);
    await deleteArts(req(url(est)));
    h.ws = 'ws-a';
    expect(await list(est)).toHaveLength(2);

    await save(est, 0, { substituir: '1' });
    expect(await list(est)).toHaveLength(1);
    await deleteArts(req(url(est)));
    expect(await list(est)).toEqual([]);
  });

  it('recusa o que não é imagem e aceita a falta da tabela', async () => {
    const { id: est } = await strategy();
    expect((await save(est, 0, {}, new Uint8Array([1, 2, 3]))).status).toBe(400);
    h.semTabela = true;
    expect(await (await save(est, 0)).json()).toEqual({ salvo: false });
    expect(await list(est)).toEqual([]);
  });
});
