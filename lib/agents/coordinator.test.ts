import { describe, expect, it, vi } from 'vitest';
import type { CompleteArgs } from '@/lib/ai/complete';
import { DEFAULT_BRAND } from '@/lib/brand';
import { ApiError } from '@/lib/api-error';
import { buildPlanPrompts, parseBriefing, planDeterministic, planRequest, postCount, requestedPosts, requestTitle, validateAiPosts } from './coordinator';
import type { PostTaskInput, ReviewTaskInput } from './order-types';

const brand = { ...DEFAULT_BRAND, nome: 'InterCert', segmento: 'Certificação digital', tomDeVoz: 'Próximo e profissional.' };

describe('briefing do pedido', () => {
  it('só o objetivo é obrigatório e o resto é limpo', () => {
    expect(parseBriefing({ objetivo: '  Divulgar   o e-CNPJ ' })).toEqual({ objetivo: 'Divulgar o e-CNPJ' });
    expect(parseBriefing({ objetivo: 'a', tema: ' b ', formato: 'story', publico: 'c', prazo: '2026-12-24', observacoes: 'linha 1\nlinha 2', extra: 'x' })).toEqual({
      objetivo: 'a',
      tema: 'b',
      formato: 'story',
      publico: 'c',
      prazo: '2026-12-24',
      observacoes: 'linha 1\nlinha 2'
    });
  });

  it('recusa o que não serve, com 400 em português', () => {
    for (const bad of [null, [], 'oi', {}, { objetivo: '   ' }, { objetivo: 3 }, { objetivo: 'a', formato: 'tv' }, { objetivo: 'a', tema: 'x'.repeat(201) }, { objetivo: 'a', publico: {} }]) {
      expect(() => parseBriefing(bad), JSON.stringify(bad)).toThrowError(ApiError);
    }
    try {
      parseBriefing({});
    } catch (e) {
      expect((e as ApiError).status).toBe(400);
      expect((e as ApiError).message).toBe('Diga o objetivo do pedido.');
    }
  });

  it('o título do pedido é o tema, ou o objetivo sem tema', () => {
    expect(requestTitle({ objetivo: 'Divulgar', tema: 'e-CNPJ' })).toBe('e-CNPJ');
    expect(requestTitle({ objetivo: 'Divulgar' })).toBe('Divulgar');
    expect(requestTitle({ objetivo: 'x'.repeat(300) }).length).toBeLessThanOrEqual(120);
  });
});

describe('quantos posts', () => {
  it('um post por pedido, salvo campanha', () => {
    expect(postCount({ objetivo: 'Post de data comemorativa' })).toBe(1);
    expect(postCount({ objetivo: 'Divulgar o serviço', formato: 'carrossel' })).toBe(1);
  });

  it('campanha vale de 2 a 4: sem número, 4; com número, o pedido; acima de 4, 4', () => {
    expect(postCount({ objetivo: 'Campanha de lançamento' })).toBe(4);
    expect(postCount({ objetivo: 'Campanha de 4 posts' })).toBe(4);
    expect(postCount({ objetivo: 'mini campanha de 3 posts' })).toBe(3);
    expect(postCount({ objetivo: 'Campanha de duas publicações' })).toBe(2);
    expect(postCount({ objetivo: 'Campanha de três posts' })).toBe(3);
    expect(postCount({ objetivo: 'Campanha de 10 posts' })).toBe(4);
    expect(postCount({ objetivo: 'Campanha de 1 post' })).toBe(1);
    expect(postCount({ objetivo: 'Divulgar', tema: 'Série de 2 posts sobre o e-CNPJ' })).toBe(2);
    expect(requestedPosts({ objetivo: 'Post comum' })).toBeNull();
  });
});

describe('plano determinístico', () => {
  it('um post avulso: Redator escreve e o Revisor confere, nessa ordem', () => {
    const tasks = planDeterministic({ objetivo: 'Post de data', tema: 'Dia do Cliente', formato: 'story', publico: 'Clientes', prazo: '2026-12-24', observacoes: 'Sem promoções' });
    expect(tasks.map((t) => [t.agent, t.kind])).toEqual([
      ['redator', 'post'],
      ['revisor-de-marca', 'revisao']
    ]);
    expect(tasks[0].titulo).toBe('Post: Dia do Cliente');
    expect(tasks[0].input).toEqual({
      ordem: 0,
      tema: 'Dia do Cliente',
      angulo: '',
      formato: 'story',
      objetivo: 'Post de data',
      publico: 'Clientes',
      prazo: '2026-12-24',
      observacoes: 'Sem promoções',
      posicao: 1,
      total: 1
    });
    expect(tasks[1].input).toEqual({ ordem: 1, postRef: 0 });
  });

  it('sem tema, o objetivo vira o tema; sem formato, feed', () => {
    const [post] = planDeterministic({ objetivo: 'Divulgar o e-CNPJ' });
    expect(post.input).toMatchObject({ tema: 'Divulgar o e-CNPJ', formato: 'feed' });
  });

  it('campanha de 4: oito tarefas em pares, ângulos e formatos variados, cada revisão no seu post', () => {
    const tasks = planDeterministic({ objetivo: 'Campanha de 4 posts', tema: 'e-CNPJ' });
    expect(tasks).toHaveLength(8);
    expect(tasks.map((t) => t.kind)).toEqual(['post', 'revisao', 'post', 'revisao', 'post', 'revisao', 'post', 'revisao']);
    const posts = tasks.filter((t) => t.kind === 'post').map((t) => t.input as PostTaskInput);
    expect(posts.map((p) => p.formato)).toEqual(['feed', 'carrossel', 'feed', 'story']);
    expect(posts.map((p) => p.posicao)).toEqual([1, 2, 3, 4]);
    expect(new Set(posts.map((p) => p.angulo)).size).toBe(4);
    expect(tasks[0].titulo).toBe('Post 1 de 4 (apresentação): e-CNPJ');
    tasks.forEach((t, i) => {
      expect(t.input.ordem).toBe(i);
      if (t.kind === 'revisao') expect((t.input as ReviewTaskInput).postRef).toBe(i - 1);
    });
  });

  it('o formato escolhido vale para a campanha toda', () => {
    const posts = planDeterministic({ objetivo: 'Campanha de 3 posts', formato: 'reel' }).filter((t) => t.kind === 'post');
    expect(posts).toHaveLength(3);
    expect(posts.every((p) => (p.input as PostTaskInput).formato === 'reel')).toBe(true);
  });

  it('nunca passa de 4 posts', () => {
    expect(planDeterministic({ objetivo: 'Campanha de 12 posts' }).filter((t) => t.kind === 'post')).toHaveLength(4);
  });

  it('é determinístico: o mesmo briefing dá o mesmo plano', () => {
    const b = { objetivo: 'Campanha de 4 posts', tema: 'x' };
    expect(planDeterministic(b)).toEqual(planDeterministic(b));
  });
});

describe('plano com IA', () => {
  const ok = JSON.stringify({
    posts: [
      { tema: 'O que é o e-CNPJ', angulo: 'Apresenta o produto', formato: 'feed' },
      { tema: 'Quanto tempo se ganha', angulo: 'Benefício', formato: 'reel' },
      { tema: 'Quem precisa de um', angulo: 'Dúvida comum', formato: 'carrossel' },
      { tema: 'Emita o seu hoje', angulo: 'Convite', formato: 'story' }
    ]
  });
  const campaign = { objetivo: 'Campanha de 4 posts', tema: 'e-CNPJ' };
  const answer = (text: string) => vi.fn(async (args: CompleteArgs) => ({ text, provider: args.provider, model: 'm' }));

  it('um post avulso nunca chama a IA', async () => {
    const complete = answer(ok);
    const plan = await planRequest({ objetivo: 'Post de data' }, brand, { complete });
    expect(complete).not.toHaveBeenCalled();
    expect(plan.usouIa).toBe(false);
    expect(plan.tarefas).toHaveLength(2);
  });

  it('numa campanha usa a IA pela tarefa plano-pedido e aproveita o que é válido', async () => {
    const complete = answer(ok);
    const plan = await planRequest(campaign, brand, { complete, provider: 'gemini', workspaceId: 'ws-1' });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0][0]).toMatchObject({ task: 'plano-pedido', provider: 'gemini', json: true, workspaceId: 'ws-1' });
    expect(plan.usouIa).toBe(true);
    const posts = plan.tarefas.filter((t) => t.kind === 'post').map((t) => t.input as PostTaskInput);
    expect(posts.map((p) => p.tema)).toEqual(['O que é o e-CNPJ', 'Quanto tempo se ganha', 'Quem precisa de um', 'Emita o seu hoje']);
    expect(posts.map((p) => p.formato)).toEqual(['feed', 'reel', 'carrossel', 'story']);
  });

  it('sem IA configurada, o plano padrão sai igual e sem aviso', async () => {
    const plan = await planRequest(campaign, brand, {});
    expect(plan.usouIa).toBe(false);
    expect(plan.avisos).toEqual([]);
    expect(plan.tarefas).toEqual(planDeterministic(campaign));
  });

  it('nunca confia na IA: resposta ruim ou erro caem no plano padrão, com aviso e sem vazar o erro', async () => {
    for (const complete of [answer('isto não é JSON'), answer('{"posts":[]}'), answer(JSON.stringify({ posts: [{ tema: 'a' }] })), vi.fn(async () => Promise.reject(new Error('sk-chave-secreta falhou')))]) {
      const plan = await planRequest(campaign, brand, { complete });
      expect(plan.usouIa).toBe(false);
      expect(plan.tarefas).toEqual(planDeterministic(campaign));
      expect(plan.avisos).toHaveLength(1);
      expect(plan.avisos.join(' ')).not.toContain('sk-chave');
    }
  });

  it('avisa quando o pedido passa de 4 posts', async () => {
    const plan = await planRequest({ objetivo: 'Campanha de 9 posts' }, brand, {});
    expect(plan.avisos[0]).toMatch(/no máximo 4 posts/);
  });

  it('valida o briefing antes de planejar', async () => {
    await expect(planRequest({ objetivo: '' }, brand, {})).rejects.toBeInstanceOf(ApiError);
  });
});

describe('validação do que vem da IA', () => {
  const b = { objetivo: 'Campanha de 2 posts' };
  const item = (tema: string, extra: Record<string, unknown> = {}) => ({ tema, angulo: 'a', formato: 'feed', ...extra });

  it('aceita exatamente a quantidade pedida; sobra é ignorada e falta é recusada', () => {
    expect(validateAiPosts([item('Um'), item('Dois'), item('Três')], b, 2)).toHaveLength(2);
    expect(validateAiPosts([item('Um')], b, 2)).toBeNull();
    expect(validateAiPosts('lixo', b, 2)).toBeNull();
    expect(validateAiPosts(undefined, b, 2)).toBeNull();
  });

  it('descarta tema vazio, repetido (sem acento e caixa), com link e formato inventado vira o padrão', () => {
    const r = validateAiPosts([item(''), item('Dia do Cliente'), item('dia do cliente'), item('Veja www.exemplo.com'), item('Outro tema', { formato: 'tv' }), 7, null], b, 2);
    expect(r?.map((p) => p.tema)).toEqual(['Dia do Cliente', 'Outro tema']);
    expect(r?.[1].formato).toBe('carrossel');
  });

  it('o formato que o dono escolheu manda sobre o da IA', () => {
    const r = validateAiPosts([item('Um', { formato: 'reel' }), item('Dois', { formato: 'story' })], { ...b, formato: 'carrossel' }, 2);
    expect(r?.map((p) => p.formato)).toEqual(['carrossel', 'carrossel']);
  });

  it('corta textos longos e tira quebras de linha', () => {
    const r = validateAiPosts([item('x'.repeat(500)), item('Dois\n\ncom   quebra', { angulo: 'y'.repeat(900) })], b, 2);
    expect(r?.[0].tema.length).toBeLessThanOrEqual(200);
    expect(r?.[1].tema).toBe('Dois com quebra');
    expect(r?.[1].angulo.length).toBeLessThanOrEqual(300);
  });
});

describe('prompt do coordenador', () => {
  it('leva o pedido e a marca, e diz que a IA só planeja', () => {
    const { system, user } = buildPlanPrompts({ objetivo: 'Campanha', tema: 'e-CNPJ', publico: 'Contadores', observacoes: 'Sem preço' }, brand, 3);
    expect(system).toContain('3 posts');
    expect(system).toMatch(/só PLANEJA/);
    expect(user).toContain('Tema: e-CNPJ');
    expect(user).toContain('Público: Contadores');
    expect(user).toContain('EMPRESA: InterCert');
    expect(user).toContain('Certificação digital');
  });
});
