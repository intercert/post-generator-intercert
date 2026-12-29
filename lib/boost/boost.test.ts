import { describe, expect, it } from 'vitest';
import { metaBoostProvider } from '@/lib/boost/meta-boost';
import { memoryBoostRepo } from '@/lib/boost/repo';
import { maxDailyCents, parseBoostInput } from '@/lib/boost/rules';
import { boostOptions, createBoost, releaseBoost, type BoostDeps } from '@/lib/boost/service';
import type { TrackedLink } from '@/lib/capture/types';
import { encryptToken, readEncryptionKey } from '@/lib/publishing/token-vault';

const env = { TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') };
const NOW = new Date('2026-12-29T15:00:00Z');
const TOKEN = 'token-de-teste';

const body = (over: Record<string, unknown> = {}) => ({
  midia: 'm1',
  chave: 'chave-1',
  diarioCentavos: 2000,
  inicio: '2026-12-30',
  fim: '2027-01-03',
  idadeMin: 25,
  idadeMax: 55,
  genero: 'todos',
  categoriaConfirmada: true,
  confirmo: true,
  totalConfirmadoCentavos: 10000,
  ...over
});

interface Sent {
  method: string;
  path: string;
  params: Record<string, string>;
}

/** Meta de mentira: registra cada pedido; `fail` devolve recusa (ou queda de rede) para o caminho dado. */
function fakeMeta(fail: Record<string, 'recusa' | 'rede'> = {}) {
  const sent: Sent[] = [];
  let n = 0;
  const fetchImpl = (async (url: URL, init: RequestInit) => {
    const method = init.method ?? 'GET';
    const path = url.pathname.split('/').slice(2).join('/');
    const params = Object.fromEntries(method === 'POST' ? (init.body as URLSearchParams) : url.searchParams);
    sent.push({ method, path, params });
    const problem = fail[`${method} ${path.split('/').pop()}`];
    if (problem === 'rede') throw new Error('queda');
    if (problem) return new Response(JSON.stringify({ error: { message: 'Parâmetro inválido', code: 100 } }), { status: 400 });
    if (path === 'me/accounts') return Response.json({ data: [{ id: '900', name: 'Página', instagram_business_account: { id: 'ig1' } }] });
    if (method === 'GET') return Response.json({ boost_eligibility_info: { eligible_to_boost: true } });
    if (method === 'DELETE') return Response.json({ success: true });
    return Response.json({ id: `novo-${++n}` });
  }) as unknown as typeof fetch;
  return { sent, fetchImpl };
}

function setup(meta = fakeMeta(), over: { permissoes?: string[]; moeda?: string } = {}) {
  const tokenCifrado = encryptToken(TOKEN, readEncryptionKey(env));
  const marks: string[] = [];
  const boosts = memoryBoostRepo([{ workspaceId: 'w1', id: 'm1', mediaId: '1789', igUserId: 'ig1', legenda: 'Certificado digital' }]);
  const link = { codigo: 'abcdefghjk', titulo: 'Oferta', ativo: true } as TrackedLink;
  const deps: BoostDeps = {
    accounts: {
      find: async () => ({ igUserId: 'ig1', username: 'x', tokenCifrado, estado: 'conectada', motivo: null, createdAt: NOW }),
      replace: async () => {
        throw new Error('não usado');
      },
      remove: async () => {},
      markState: async (_w, _t, estado) => {
        marks.push(estado);
        return true;
      }
    },
    configs: { find: async () => ({ adAccountId: '123456', pixelId: null }), save: async (_w, c) => c },
    ads: {
      lerPermissoes: async () => over.permissoes ?? ['ads_read', 'ads_management'],
      lerConta: async () => ({ nome: 'Conta', moeda: over.moeda ?? 'BRL', fuso: 'America/Sao_Paulo', ativa: true })
    },
    provider: metaBoostProvider(meta.fetchImpl),
    boosts,
    links: { list: async () => [link] },
    baseUrl: 'https://painel.exemplo.test',
    workspaceId: 'w1',
    env,
    now: () => NOW
  };
  const posts = () => meta.sent.filter((s) => s.method === 'POST');
  return { deps, boosts, meta, posts, marks };
}

describe('regras do impulsionamento', () => {
  it('o teto vem do ambiente e um valor ilegível volta ao padrão', () => {
    expect(maxDailyCents({})).toBe(5000);
    expect(maxDailyCents({ BOOST_MAX_DAILY_CENTS: '8000' })).toBe(8000);
    expect(maxDailyCents({ BOOST_MAX_DAILY_CENTS: 'muito' })).toBe(5000);
    expect(maxDailyCents({ BOOST_MAX_DAILY_CENTS: '0' })).toBe(5000);
  });

  it.each([
    ['acima do teto', { diarioCentavos: 5001 }],
    ['com fração de centavo', { diarioCentavos: 10.5 }],
    ['sem término', { fim: undefined }],
    ['começando hoje', { inicio: '2026-12-29' }],
    ['com um dia só', { fim: '2026-12-30' }],
    ['com mais de 30 dias', { fim: '2027-01-29' }],
    ['com data que não existe', { fim: '2027-02-30' }],
    ['com menor de idade', { idadeMin: 16 }],
    ['sem confirmação', { confirmo: false }],
    ['sem a declaração de categoria', { categoriaConfirmada: false }],
    ['com total diferente do visto', { totalConfirmadoCentavos: 9999 }]
  ])('recusa o pedido %s', (_nome, over) => {
    expect(() => parseBoostInput(body(over), NOW, 5000)).toThrow();
  });
});

describe('criação na Meta', () => {
  it.each([
    ['sem link', {}],
    ['com link rastreado', { linkCodigo: 'abcdefghjk' }]
  ])('cria tudo pausado e nenhum pedido leva ACTIVE (%s)', async (_nome, over) => {
    const { deps, meta, posts } = setup();
    const view = await createBoost(deps, body(over));
    expect(view.estado).toBe('criado');
    expect(view.gerenciadorUrl).toContain('act=123456');
    expect(posts().map((s) => s.path.split('/').pop())).toEqual(['campaigns', 'adsets', 'adcreatives', 'ads']);
    expect(JSON.stringify(meta.sent.map((s) => s.params))).not.toContain('ACTIVE');
    for (const s of posts()) if (!s.path.endsWith('adcreatives')) expect(s.params.status).toBe('PAUSED');
    const [, adset, creative] = posts();
    expect(adset.params.lifetime_budget).toBe('10000');
    expect(adset.params.end_time).toBe('2027-01-03T23:59:59-0300');
    expect(creative.params.source_instagram_media_id).toBe('1789');
    expect(creative.params.call_to_action ?? '').toBe('linkCodigo' in over ? JSON.stringify({ type: 'LEARN_MORE', value: { link: 'https://painel.exemplo.test/c/abcdefghjk' } }) : '');
    expect(JSON.stringify(view)).not.toContain(TOKEN);
  });

  it('não cria nada sem confirmação', async () => {
    const { deps, meta } = setup();
    await expect(createBoost(deps, body({ confirmo: undefined }))).rejects.toThrow('confirmar');
    expect(meta.sent).toHaveLength(0);
  });

  it('clique duplo e reenvio não criam duas campanhas', async () => {
    const { deps, posts } = setup();
    const results = await Promise.allSettled([createBoost(deps, body()), createBoost(deps, body()), createBoost(deps, body({ chave: 'chave-2' }))]);
    expect(results.filter((r) => r.status === 'rejected').length).toBeLessThanOrEqual(1);
    expect(posts().filter((s) => s.path.endsWith('campaigns'))).toHaveLength(1);
    await createBoost(deps, body());
    await expect(createBoost(deps, body({ chave: 'chave-3' }))).rejects.toThrow('Já existe');
    expect(posts()).toHaveLength(4);
  });

  it('sem ads_management explica e não cria', async () => {
    const { deps, posts } = setup(fakeMeta(), { permissoes: ['ads_read'] });
    await expect(createBoost(deps, body())).rejects.toThrow('ads_management');
    expect(posts()).toHaveLength(0);
    await expect(boostOptions(deps, 'm1')).resolves.toMatchObject({ estado: 'indisponivel' });
  });

  it('conta em outra moeda não cria', async () => {
    const { deps, posts } = setup(fakeMeta(), { moeda: 'USD' });
    await expect(createBoost(deps, body())).rejects.toThrow('USD');
    expect(posts()).toHaveLength(0);
  });

  it('falha no meio apaga o que foi criado e libera o post', async () => {
    const { deps, meta, boosts } = setup(fakeMeta({ 'POST ads': 'recusa' }));
    await expect(createBoost(deps, body())).rejects.toThrow('foi apagado');
    expect(meta.sent.filter((s) => s.method === 'DELETE').map((s) => s.path)).toEqual(['novo-1', 'novo-3']);
    expect(boosts.rows[0]).toMatchObject({ estado: 'falhou', trava: null, campaignId: null });
  });

  it('se não conseguir apagar, registra o que sobrou e segura o post', async () => {
    const meta = fakeMeta({ 'POST adsets': 'recusa', 'DELETE novo-1': 'rede' });
    const { deps, boosts } = setup(meta);
    await expect(createBoost(deps, body())).rejects.toThrow('campanha novo-1');
    expect(boosts.rows[0]).toMatchObject({ estado: 'incompleto', trava: 'm1', campaignId: 'novo-1' });
  });

  it('queda na criação da campanha fica como incerta até o dono liberar', async () => {
    const { deps, boosts } = setup(fakeMeta({ 'POST campaigns': 'rede' }));
    await expect(createBoost(deps, body())).rejects.toThrow('confira no Gerenciador');
    expect(boosts.rows[0]).toMatchObject({ estado: 'incompleto', trava: 'm1' });
    await releaseBoost(deps, boosts.rows[0].id);
    expect(boosts.rows[0].trava).toBeNull();
  });

  it('o registro de outra empresa não é alcançado', async () => {
    const { deps, boosts } = setup();
    await createBoost(deps, body());
    await expect(releaseBoost({ ...deps, workspaceId: 'w2' }, boosts.rows[0].id)).rejects.toThrow('não encontrado');
    await expect(createBoost({ ...deps, workspaceId: 'w2' }, body())).rejects.toThrow('Não encontrei');
  });
});
