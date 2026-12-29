// INV-5 e E02-REQ-05: tudo exige login, exceto o login, o endereço assinado da imagem e os jobs do agendador (que se
// protegem pelo JOBS_SECRET). Cada rota nova nasce protegida.
import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { SESSION_COOKIE, createSessionToken } from '@/lib/auth';
import { proxy } from '@/proxy';

let cookie = '';

beforeAll(async () => {
  process.env.LOGIN_EMAIL = 'teste@exemplo.com';
  process.env.LOGIN_PASSWORD = 'senha-de-teste';
  cookie = `${SESSION_COOKIE}=${await createSessionToken()}`;
});

const request = (path: string, withLogin: boolean) =>
  new NextRequest(`http://localhost${path}`, { headers: withLogin ? { cookie } : {} });

describe('proxy: Instagram só com login', () => {
  it('a rota da conta sem login responde 401 em JSON', async () => {
    const res = await proxy(request('/api/instagram/account', false));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Não autenticado.' });
  });

  it('E01-REQ-10: "Conferir agora" sem login responde 401 e não consulta a Meta', async () => {
    const res = await proxy(request('/api/instagram/account/verificar', false));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Não autenticado.' });
  });

  it('a tela /instagram sem login redireciona para o login', async () => {
    const res = await proxy(request('/instagram', false));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/login?next=%2Finstagram');
  });

  it('com login a rota e a tela passam', async () => {
    for (const path of ['/api/instagram/account', '/api/instagram/account/verificar', '/instagram']) {
      const res = await proxy(request(path, true));
      expect(res.headers.get('location')).toBeNull();
      expect(res.status).toBe(200);
    }
  });

  it('E02-REQ-05: a imagem assinada é a única rota pública além do login', async () => {
    const res = await proxy(request('/api/public/media/pub1/123-abc', false));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('o manifesto do aplicativo abre sem login, para o navegador deixar instalar', async () => {
    const res = await proxy(request('/manifest.webmanifest', false));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('E02-REQ-14: os jobs do agendador passam pelo proxy; o segredo é conferido dentro da rota', async () => {
    const res = await proxy(request('/api/jobs/publicar-agendadas', false));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('E03-REQ-05: o job de insights também passa pelo proxy e se protege pelo segredo', async () => {
    const res = await proxy(request('/api/jobs/coletar-insights', false));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('E03-REQ-12: as rotas de insights da tela, quando existirem, seguem atrás do login', async () => {
    for (const path of ['/api/insights', '/api/insights/atualizar', '/insights']) {
      expect((await proxy(request(path, false))).status, path).not.toBe(200);
    }
  });

  it('E02-REQ-05/10: publicações, posts, geração e jobs futuros seguem atrás do login', async () => {
    for (const path of [
      '/api/publications',
      '/api/posts/2026-12-20/image',
      '/api/generate',
      '/api/jobs',
      '/api/jobsx/publicar-agendadas',
      '/api/publications/abc',
      '/api/public',
      '/api/public/outra-coisa',
      '/api/public/media',
      '/api/publicmedia/x'
    ]) {
      const res = await proxy(request(path, false));
      expect(res.status, path).toBe(401);
    }
  });

  it('caminho que tenta escapar da exceção com ../ cai na rota de verdade e pede login', async () => {
    for (const path of ['/api/public/media/../../posts/2026-12-20/image', '/api/public/media/%2e%2e/%2e%2e/publications']) {
      const res = await proxy(request(path, false));
      expect(res.status, path).toBe(401);
    }
  });
});

describe('proxy: aprovação do cliente por link', () => {
  it('a página e as rotas públicas do link passam sem login, com os cabeçalhos de privacidade', async () => {
    const code = 'A'.repeat(43);
    for (const path of [`/aprovar/${code}`, `/api/public/aprovacao/${code}`, `/api/public/aprovacao/${code}/imagem`]) {
      const res = await proxy(request(path, false));
      expect(res.status, path).toBe(200);
      expect(res.headers.get('location'), path).toBeNull();
      expect(res.headers.get('referrer-policy'), path).toBe('no-referrer');
      expect(res.headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
    }
  });

  it('as rotas do DONO para criar, ver e cancelar o link seguem atrás do login', async () => {
    for (const path of ['/api/agentes/cliente-link', '/api/agentes/cliente-link/cancelar', '/api/agentes/cliente-link?taskId=abc']) {
      const res = await proxy(request(path, false));
      expect(res.status, path).toBe(401);
    }
  });

  it('nada além das duas exceções: o prefixo precisa ser exato', async () => {
    for (const path of [
      '/aprovar',
      '/aprovacoes',
      '/aprovacoes/x',
      '/aprovarx/abc',
      '/api/public/aprovacao',
      '/api/public/aprovacaox/abc',
      '/api/public/aprova/abc',
      '/api/aprovar/abc',
      '/api/agentes/aprovacoes'
    ]) {
      const res = await proxy(request(path, false));
      expect(res.status, path).not.toBe(200);
      expect(res.headers.get('x-robots-tag'), path).toBeNull();
    }
  });

  it('tentar escapar da exceção com ../ cai na rota de verdade e pede login', async () => {
    for (const path of ['/aprovar/../clientes', '/aprovar/%2e%2e/aprovacoes', '/api/public/aprovacao/../../agentes/aprovacoes']) {
      const res = await proxy(request(path, false));
      // A URL é normalizada antes do proxy: o que sobra é a rota protegida
      expect(res.headers.get('x-robots-tag'), path).toBeNull();
      expect([307, 401], path).toContain(res.status);
    }
  });
});

describe('proxy: clientes só com login', () => {
  it('a lista, a ficha, a troca do cliente ativo e a tela exigem login', async () => {
    for (const path of ['/api/clientes', '/api/clientes/abc', '/api/clientes/ativo']) {
      expect((await proxy(request(path, false))).status, path).toBe(401);
    }
    expect((await proxy(request('/clientes', false))).status).toBe(307);
  });

  it('com login passam', async () => {
    for (const path of ['/api/clientes', '/api/clientes/ativo', '/clientes']) {
      expect((await proxy(request(path, true))).status, path).toBe(200);
    }
  });
});

describe('proxy: Anúncios só com login', () => {
  it('as rotas de anúncios sem login respondem 401', async () => {
    for (const path of ['/api/anuncios', '/api/anuncios/config']) {
      expect((await proxy(request(path, false))).status).toBe(401);
    }
  });
});

describe('proxy: captura de contatos e página da bio', () => {
  const code = 'abcdefgh23';

  it('só as quatro formas exatas passam sem login, com os cabeçalhos de privacidade', async () => {
    for (const path of [`/c/${code}`, `/b/${code}`, `/api/public/captura/${code}`, `/api/public/captura/${code}/clique`, `/api/public/bio/${code}`]) {
      const res = await proxy(request(path, false));
      expect(res.status, path).toBe(200);
      expect(res.headers.get('location'), path).toBeNull();
      expect(res.headers.get('referrer-policy'), path).toBe('no-referrer');
      expect(res.headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
    }
  });

  it('nada parecido passa, e as rotas do dono seguem atrás do login', async () => {
    for (const path of [
      '/c',
      '/b',
      `/c/${code}/x`,
      `/cc/${code}`,
      '/calendario',
      '/api/public/captura',
      `/api/public/captura/${code}/outra`,
      `/api/public/bio/${code}/x`,
      `/api/c/${code}`,
      '/c/../leads',
      '/api/public/captura/../../links',
      '/links',
      '/api/links',
      '/api/links/config',
      '/api/links/resultados',
      '/api/links/abc',
      '/api/leads',
      '/api/leads/novos'
    ]) {
      const res = await proxy(request(path, false));
      expect([307, 401], path).toContain(res.status);
    }
  });
});
