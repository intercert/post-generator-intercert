// Rotas /api/clientes com o banco (Prisma) simulado na memória: sem rede, sem banco e sem chave de verdade.
// Provam: criação com slug único (inclusive em colisão), validação da ficha, troca do cliente ativo por cookie e
// que nenhuma resposta traz token, chave ou texto cifrado da conta do Instagram.
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface WsRow {
  id: string;
  name: string;
  slug: string;
  profile: Record<string, unknown> | null;
  accounts: Array<{ estado: string; tokenCifrado: string }>;
}

const SECRET_TOKEN = 'v1.SEGREDO-CIFRADO-DE-TESTE';

const h = vi.hoisted(() => {
  const state = { rows: [] as WsRow[], posts: [] as Array<{ workspaceId: string; date: string }>, seq: 0, failNextCreateWithUnique: false };
  const view = (r: WsRow) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    clientProfile: r.profile ? { responsavel: null, email: null, telefone: null, site: null, instagram: null, notas: null, ativo: true, ...r.profile } : null,
    _count: { instagramAccounts: r.accounts.filter((a) => ['conectada', 'perto_de_vencer'].includes(a.estado)).length }
  });
  const prisma = {
    workspace: {
      upsert: async () => {
        let r = state.rows.find((x) => x.slug === 'default');
        if (!r) {
          r = { id: 'w-padrao', name: 'Minha empresa', slug: 'default', profile: null, accounts: [] };
          state.rows.push(r);
        }
        return { id: r.id };
      },
      findMany: async ({ where }: { where?: { slug?: { startsWith: string } } } = {}) => {
        const rows = state.rows.filter((r) => !where?.slug || r.slug.startsWith(where.slug.startsWith));
        return rows.map(view).sort((a, b) => a.name.localeCompare(b.name));
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = state.rows.find((x) => x.id === where.id);
        return r ? view(r) : null;
      },
      count: async () => state.rows.length,
      create: async ({ data }: { data: { name: string; slug: string; clientProfile: { create: Record<string, unknown> } } }) => {
        if (state.failNextCreateWithUnique) {
          state.failNextCreateWithUnique = false;
          // Outra criação gravou o mesmo slug no meio do caminho
          state.rows.push({ id: `w-corrida-${++state.seq}`, name: 'Corrida', slug: data.slug, profile: null, accounts: [] });
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        if (state.rows.some((r) => r.slug === data.slug)) throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        const r: WsRow = { id: `w-${++state.seq}`, name: data.name, slug: data.slug, profile: { ...data.clientProfile.create }, accounts: [] };
        state.rows.push(r);
        return { id: r.id };
      },
      update: async ({ where, data }: { where: { id: string }; data: { name: string } }) => {
        const r = state.rows.find((x) => x.id === where.id)!;
        r.name = data.name;
        return { id: r.id };
      }
    },
    clientProfile: {
      upsert: async ({ where, create, update }: { where: { workspaceId: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const r = state.rows.find((x) => x.id === where.workspaceId)!;
        r.profile = r.profile ? { ...r.profile, ...update } : { ...create };
        return {};
      }
    },
    post: {
      groupBy: async ({ where }: { where: { workspaceId: { in: string[] }; date: { startsWith: string } } }) => {
        const counts = new Map<string, number>();
        for (const p of state.posts) {
          if (where.workspaceId.in.includes(p.workspaceId) && p.date.startsWith(where.date.startsWith)) counts.set(p.workspaceId, (counts.get(p.workspaceId) ?? 0) + 1);
        }
        return [...counts].map(([workspaceId, n]) => ({ workspaceId, _count: { _all: n } }));
      }
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET, POST } from '@/app/api/clientes/route';
import { GET as GET_ONE, PATCH } from '@/app/api/clientes/[id]/route';
import { POST as POST_ATIVO } from '@/app/api/clientes/ativo/route';

const json = (method: string, body: unknown, url = 'http://localhost/api/clientes') =>
  new Request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

beforeEach(() => {
  h.state.rows = [{ id: 'w-padrao', name: 'Minha empresa', slug: 'default', profile: null, accounts: [{ estado: 'conectada', tokenCifrado: SECRET_TOKEN }] }];
  h.state.posts = [];
  h.state.seq = 0;
  h.state.failNextCreateWithUnique = false;
});

describe('GET /api/clientes', () => {
  it('lista os clientes com Instagram conectado e posts do mês, sem token', async () => {
    h.state.rows.push({ id: 'w-ana', name: 'Ana Doces', slug: 'ana-doces', profile: { responsavel: 'Ana', instagram: 'anadoces', ativo: false }, accounts: [{ estado: 'vencida', tokenCifrado: SECRET_TOKEN }] });
    h.state.posts = [
      { workspaceId: 'w-padrao', date: `${thisMonth()}-03` },
      { workspaceId: 'w-padrao', date: `${thisMonth()}-04` },
      { workspaceId: 'w-padrao', date: '2020-01-04' },
      { workspaceId: 'w-ana', date: `${thisMonth()}-05` }
    ];
    const res = await GET();
    const text = await res.text();
    const body = JSON.parse(text);
    expect(res.status).toBe(200);
    expect(body.activeId).toBe('w-padrao');
    expect(body.clients).toEqual([
      { id: 'w-ana', nome: 'Ana Doces', slug: 'ana-doces', ativo: false, responsavel: 'Ana', instagram: 'anadoces', instagramConectado: false, postsDoMes: 1 },
      { id: 'w-padrao', nome: 'Minha empresa', slug: 'default', ativo: true, responsavel: null, instagram: null, instagramConectado: true, postsDoMes: 2 }
    ]);
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text).not.toMatch(/token/i);
  });
});

describe('POST /api/clientes', () => {
  it('cria o cliente com slug gerado do nome e a ficha', async () => {
    const res = await POST(json('POST', { nome: '  Clínica   Sorriso ', responsavel: 'Dra. Lia', instagram: '@clinicasorriso', site: 'sorriso.com.br' }));
    expect(res.status).toBe(201);
    const { client } = await res.json();
    expect(client).toMatchObject({ nome: 'Clínica Sorriso', slug: 'clinica-sorriso', padrao: false, instagramConectado: false, postsDoMes: 0 });
    expect(client.ficha).toMatchObject({ responsavel: 'Dra. Lia', instagram: 'clinicasorriso', site: 'https://sorriso.com.br', ativo: true });
    expect(h.state.rows).toHaveLength(2);
  });

  it('colisão de slug: o segundo "Ana" vira "ana-2" e o terceiro "ana-3"', async () => {
    const slugs: string[] = [];
    for (let i = 0; i < 3; i++) slugs.push((await (await POST(json('POST', { nome: 'Ana' }))).json()).client.slug);
    expect(slugs).toEqual(['ana', 'ana-2', 'ana-3']);
  });

  it('corrida: se outro pedido pega o slug no meio, tenta de novo com o próximo livre', async () => {
    h.state.failNextCreateWithUnique = true;
    const res = await POST(json('POST', { nome: 'Loja Sol' }));
    expect(res.status).toBe(201);
    expect((await res.json()).client.slug).toBe('loja-sol-2');
  });

  it('nome obrigatório, com limite, e ficha inválida é recusada sem criar nada', async () => {
    for (const body of [{}, { nome: '   ' }, { nome: 'x'.repeat(121) }, { nome: 'Ok', email: 'sem-arroba' }, { nome: 'Ok', site: 'javascript:alert(1)' }]) {
      const res = await POST(json('POST', body));
      expect(res.status).toBe(400);
      expect(typeof (await res.json()).error).toBe('string');
    }
    expect(h.state.rows).toHaveLength(1);
  });

  it('corpo que não é JSON é recusado', async () => {
    const res = await POST(new Request('http://localhost/api/clientes', { method: 'POST', body: 'oi' }));
    expect(res.status).toBe(400);
  });
});

describe('GET e PATCH /api/clientes/[id]', () => {
  it('ficha de um cliente que não existe: 404', async () => {
    expect((await GET_ONE(new Request('http://localhost/x'), ctx('nada'))).status).toBe(404);
    expect((await PATCH(json('PATCH', { notas: 'x' }), ctx('nada'))).status).toBe(404);
  });

  it('a empresa padrão, sem ficha gravada, devolve a ficha em branco e ativa', async () => {
    const { client } = await (await GET_ONE(new Request('http://localhost/x'), ctx('w-padrao'))).json();
    expect(client).toMatchObject({ padrao: true, instagramConectado: true });
    expect(client.ficha).toEqual({ responsavel: null, email: null, telefone: null, site: null, instagram: null, notas: null, ativo: true });
    expect(JSON.stringify(client)).not.toContain(SECRET_TOKEN);
  });

  it('PATCH grava só os campos enviados e limpa os que vêm vazios', async () => {
    await PATCH(json('PATCH', { responsavel: 'Bia', telefone: '(11) 9999-0000', notas: 'Gosta de azul' }), ctx('w-padrao'));
    const res = await PATCH(json('PATCH', { telefone: '', nome: ' Nome Novo ' }), ctx('w-padrao'));
    const { client } = await res.json();
    expect(client.nome).toBe('Nome Novo');
    expect(client.slug).toBe('default');
    expect(client.ficha).toMatchObject({ responsavel: 'Bia', telefone: null, notas: 'Gosta de azul', ativo: true });
  });

  it('PATCH com dado inválido responde 400 e não muda nada', async () => {
    const res = await PATCH(json('PATCH', { email: 'ruim' }), ctx('w-padrao'));
    expect(res.status).toBe(400);
    expect(h.state.rows[0].profile).toBeNull();
  });

  it('desativar um cliente mantém os dados; a empresa padrão não pode ser desativada', async () => {
    h.state.rows.push({ id: 'w-ana', name: 'Ana', slug: 'ana', profile: { notas: 'tudo guardado' }, accounts: [] });
    const off = await PATCH(json('PATCH', { ativo: false }), ctx('w-ana'));
    expect((await off.json()).client.ficha).toMatchObject({ ativo: false, notas: 'tudo guardado' });
    expect(h.state.rows.some((r) => r.id === 'w-ana')).toBe(true);
    expect((await PATCH(json('PATCH', { ativo: false }), ctx('w-padrao'))).status).toBe(409);
  });

  it('não há DELETE: os dados de um cliente nunca são apagados por esta rota', async () => {
    const mod = await import('@/app/api/clientes/[id]/route');
    expect('DELETE' in mod).toBe(false);
  });
});

describe('POST /api/clientes/ativo', () => {
  it('grava o cookie httpOnly, sameSite lax, do cliente que existe', async () => {
    h.state.rows.push({ id: 'w-ana', name: 'Ana', slug: 'ana', profile: { ativo: true }, accounts: [] });
    const res = await POST_ATIVO(json('POST', { id: 'w-ana' }, 'http://localhost/api/clientes/ativo'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, id: 'w-ana', nome: 'Ana' });
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('cliente_ativo=w-ana');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it('em HTTPS o cookie é Secure', async () => {
    const res = await POST_ATIVO(
      new Request('http://localhost/api/clientes/ativo', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-proto': 'https' }, body: JSON.stringify({ id: 'w-padrao' }) })
    );
    expect(res.headers.get('set-cookie')).toMatch(/Secure/i);
  });

  it('cliente que não existe: 404 e nenhum cookie', async () => {
    const res = await POST_ATIVO(json('POST', { id: 'w-fantasma' }, 'http://localhost/api/clientes/ativo'));
    expect(res.status).toBe(404);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('cliente inativo: 409 e nenhum cookie', async () => {
    h.state.rows.push({ id: 'w-velho', name: 'Velho', slug: 'velho', profile: { ativo: false }, accounts: [] });
    const res = await POST_ATIVO(json('POST', { id: 'w-velho' }, 'http://localhost/api/clientes/ativo'));
    expect(res.status).toBe(409);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('id ausente ou que não é texto: 400', async () => {
    for (const body of [{}, { id: 7 }, { id: '  ' }]) {
      expect((await POST_ATIVO(json('POST', body, 'http://localhost/api/clientes/ativo'))).status).toBe(400);
    }
  });
});
