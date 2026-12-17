// Teste da rota /api/agentes/revisor-marca com o banco e a IA simulados: sem rede, sem banco e sem chave de verdade.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);

const h = vi.hoisted(() => {
  // Uma IA "configurada" para a rota escolher o provedor; a chave nunca pode aparecer na resposta
  process.env.GEMINI_API_KEY = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);
  const state = {
    brandRow: null as null | { profile: string; logo: string; logoClara: string },
    asked: [] as Array<Record<string, unknown>>,
    answer: '{"pontos":[]}',
    fail: false
  };
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    brand: { findUnique: async () => state.brandRow }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
vi.mock('@/lib/ai/complete', () => ({
  completeText: async (args: Record<string, unknown>) => {
    h.state.asked.push(args);
    if (h.state.fail) throw new Error(`falhou com a chave ${SECRET}`);
    return { text: h.state.answer, provider: args.provider, model: 'modelo-teste' };
  }
}));

import { POST } from '@/app/api/agentes/revisor-marca/route';

const call = (body: unknown) =>
  POST(new Request('http://localhost/api/agentes/revisor-marca', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

/** O corpo vem com espaços de keep-alive antes do JSON. */
const read = async (res: Response) => {
  const text = await res.text();
  return { text, json: JSON.parse(text) as { error?: string; review?: { veredito: string; pontos: Array<Record<string, unknown>>; parecer: string; ia: Record<string, unknown> } } };
};

const POST_OK = { titulo: 'Certificado digital', legenda: 'Cuidar do certificado digital da sua empresa fica simples com a InterCert. #certificadodigital' };

beforeEach(() => {
  h.state.asked.length = 0;
  h.state.answer = '{"pontos":[]}';
  h.state.fail = false;
  h.state.brandRow = { profile: JSON.stringify({ nome: 'InterCert', tomDeVoz: 'Próximo e profissional.' }), logo: '', logoClara: '' };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('/api/agentes/revisor-marca', () => {
  it('devolve o parecer do post; a IA vai pela tarefa revisao-marca com a marca do banco, e nada traz a chave', async () => {
    h.state.answer = JSON.stringify({ pontos: [{ tipo: 'tom', gravidade: 'atencao', trecho: 'fica simples', motivo: 'Genérico.', sugestao: 'fica muito mais simples' }] });
    const res = await call({ post: POST_OK });
    const { text, json } = await read(res);
    expect(res.status).toBe(200);
    expect(json.review).toMatchObject({ veredito: 'ajustar', ia: { usada: true, provider: 'gemini', model: 'modelo-teste' } });
    expect(json.review?.pontos).toHaveLength(1);

    expect(h.state.asked).toHaveLength(1);
    expect(h.state.asked[0]).toMatchObject({ task: 'revisao-marca', provider: 'gemini', json: true, workspaceId: 'workspace-teste' });
    expect(String(h.state.asked[0].user)).toContain('Tom de voz: Próximo e profissional.');
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/api[_-]?key/i);
  });

  it('aceita o post direto no corpo, com o formato, e a IA pedida', async () => {
    const res = await call({ ...POST_OK, formato: 'instagram-story', provider: 'gemini' });
    const { json } = await read(res);
    // Story não tem legenda: a hashtag do texto vira informação
    expect(json.review?.ia).toMatchObject({ usada: true });
    expect(h.state.asked[0].provider).toBe('gemini');
    expect(json.review?.pontos.some((p) => p.tipo === 'hashtags')).toBe(true);
  });

  it('a IA falha: o parecer sai só com as checagens automáticas, sem o erro nem a chave', async () => {
    h.state.fail = true;
    const { text, json } = await read(await call({ post: { ...POST_OK, legenda: 'x'.repeat(2300) } }));
    expect(json.review?.veredito).toBe('revisar');
    expect(json.review?.ia).toMatchObject({ usada: false });
    expect(json.review?.parecer).toContain('Conferência parcial');
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('falhou com a chave');
  });

  it('sem identidade salva, usa a padrão e avisa no parecer; não grava nada (sem escrita no banco)', async () => {
    h.state.brandRow = null;
    const { json } = await read(await call({ post: POST_OK }));
    expect(json.review?.parecer).toContain('identidade da empresa ainda não foi configurada');
    // O mock do banco só tem leitura: qualquer gravação teria lançado erro
    expect(json.error).toBeUndefined();
  });

  it('erros esperados vão no corpo: post vazio, IA inválida e corpo que não é JSON', async () => {
    expect((await read(await call({ post: {} }))).json.error).toContain('título ou a legenda');
    expect((await read(await call({ post: POST_OK, provider: 'chatbot' }))).json.error).toBe('Modelo de IA inválido.');
    const bad = await POST(new Request('http://localhost/api/agentes/revisor-marca', { method: 'POST', body: 'não é json' }));
    expect((await read(bad)).json.error).toContain('Corpo da requisição inválido');
    expect(h.state.asked).toHaveLength(0);
  });
});
