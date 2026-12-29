// O Estrategista com a IA simulada: o prompt, a validação das propostas e o que acontece quando a IA erra. Sem rede, sem
// banco e sem chave de API.
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { DEFAULT_BRAND, normalizeBrand } from '@/lib/brand';
import type { CalendarEntry } from '@/lib/calendar';
import type { MediaPostView } from '@/lib/publishing/media-view';
import {
  COUNT_DEFAULT,
  buildStrategistSystem,
  buildStrategistUser,
  daysOfMonth,
  freeDays,
  isBrandConfigured,
  normalizeFormat,
  parseCount,
  parseMonth,
  proposeMonth,
  topPerformers,
  validateProposals,
  type StrategistInput
} from '@/lib/agents/strategist';

const brand = normalizeBrand({ nome: 'Intercert', segmento: 'Certificação digital e soluções de identidade', conhecimento: 'O Bird ID é o app de certificado em nuvem.', tomDeVoz: 'Próximo e profissional' });

const entry = (date: string, ocasioes: string[] = [], objetivo = '', slot: 1 | 2 = 1): CalendarEntry => ({ date, slot, ocasioes, objetivo, detalhes: '', status: 'pendente' });

function media(id: string, legenda: string, likes: number | null, comments: number | null, tipo: MediaPostView['tipo'] = 'FEED', publishedAt = '2026-12-01T12:00:00.000Z'): MediaPostView {
  return { id, tipo, origem: 'instagram', publishedAt, legenda, permalink: null, thumbnail: null, contagens: { likes, comments }, ultima: null, tentativa: null, serie: [] };
}

const input = (over: Partial<StrategistInput> = {}): StrategistInput => ({
  month: '2027-01',
  count: 4,
  brand,
  entries: [entry('2027-01-01', ['Confraternização Universal']), entry('2027-01-15', [], 'postar para engajamento')],
  recentThemes: ['Que 2027 comece com **tudo sob controle.**', 'Certificado digital em 5 passos'],
  topPosts: [{ titulo: 'Bird ID: assine de onde estiver', formato: 'Carrossel', curtidas: 120, comentarios: 14, total: 134 }],
  today: '2026-12-17',
  ...over
});

const proposal = (over: Record<string, unknown> = {}) => ({
  data: '2027-01-05',
  tema: 'Assine contratos de qualquer lugar',
  formato: 'carrossel',
  objetivo: 'Mostrar o Bird ID em uso',
  ocasiao: '',
  justificativa: 'Início do ano é quando as equipes renovam contratos.',
  ...over
});

const answerWith = (propostas: unknown): CompleteResult => ({ text: JSON.stringify({ propostas }), provider: 'claude', model: 'modelo-teste' });

describe('pedido', () => {
  it('lê o mês e recusa o que não é AAAA-MM', () => {
    expect(parseMonth('2027-01')).toEqual({ year: 2027, month: 0 });
    for (const bad of ['2027-13', '2027-1', '27-01', '', 5, null, '2027-01-05']) expect(parseMonth(bad)).toBeNull();
  });

  it('a quantidade padrão é 8 e vai de 4 a 30', () => {
    expect(parseCount(undefined)).toBe(COUNT_DEFAULT);
    expect(COUNT_DEFAULT).toBe(8);
    expect(parseCount(4)).toBe(4);
    expect(parseCount('16')).toBe(16);
    for (const bad of [3, 31, 8.5, 'muitas', -1]) expect(() => parseCount(bad)).toThrow(ApiError);
  });

  it('os dias livres tiram os ocupados e os que já passaram', () => {
    const days = freeDays('2027-01', [entry('2027-01-01'), entry('2027-01-15')], '2027-01-10');
    expect(daysOfMonth('2027-01')).toHaveLength(31);
    expect(days[0]).toBe('2027-01-10');
    expect(days).not.toContain('2027-01-15');
    expect(days).toHaveLength(31 - 9 - 1);
  });

  it('a marca de exemplo não conta como configurada', () => {
    expect(isBrandConfigured(null)).toBe(false);
    expect(isBrandConfigured(normalizeBrand({}))).toBe(false);
    expect(isBrandConfigured(DEFAULT_BRAND)).toBe(false);
    expect(isBrandConfigured(brand)).toBe(true);
    expect(isBrandConfigured(normalizeBrand({ segmento: 'Contabilidade' }))).toBe(true);
  });
});

describe('o que funcionou', () => {
  it('pega os 5 posts de mais curtidas mais comentários e ignora os sem números', () => {
    const posts = [
      media('a', 'Post A', 10, 1),
      media('b', 'Post B', 200, 30),
      media('c', 'Sem números', null, null),
      media('d', 'Post D', 0, 0),
      media('e', 'Post E', 50, null),
      media('f', 'Post F', 5, 5),
      media('g', 'Post G', 90, 10, 'REELS'),
      media('h', 'Post H', 1, 0)
    ];
    const top = topPerformers(posts);
    expect(top.map((t) => t.titulo)).toEqual(['Post B', 'Post G', 'Post E', 'Post A', 'Post F']);
    expect(top[0]).toMatchObject({ curtidas: 200, comentarios: 30, total: 230, formato: 'Feed' });
    expect(top[1].formato).toBe('Reel');
    expect(top[2]).toMatchObject({ curtidas: 50, comentarios: null, total: 50 });
  });
});

describe('prompt', () => {
  const user = buildStrategistUser(input());

  it('leva a marca, as datas, o calendário, os temas recentes e o que funcionou', () => {
    expect(user).toContain('janeiro de 2027');
    expect(user).toContain('proponha 4 posts');
    expect(user).toContain('Intercert');
    expect(user).toContain('Certificação digital e soluções de identidade');
    expect(user).toContain('Bird ID é o app de certificado em nuvem');
    expect(user).toContain('1 de janeiro: Confraternização Universal');
    expect(user).toContain('15 de janeiro: postar para engajamento');
    expect(user).toContain('Certificado digital em 5 passos');
    expect(user).toContain('Bird ID: assine de onde estiver');
    expect(user).toContain('120 curtidas, 14 comentários');
  });

  it('só oferece os dias livres: nenhum dia ocupado nem passado', () => {
    const free = user.split('DIAS LIVRES (use só estes):\n')[1].split('\n\n')[0];
    expect(free).toContain('2027-01-02');
    // 01/01 só tem a data comemorativa anotada: continua livre para a pauta aproveitar
    expect(free).toContain('2027-01-01 ');
    expect(free).not.toContain('2027-01-15');
    expect(user).toContain('2027-01-02 (sáb)');
  });

  it('sem posts nem desempenho, avisa em vez de inventar', () => {
    const empty = buildStrategistUser(input({ recentThemes: [], topPosts: [], entries: [] }));
    expect(empty).toContain('(nenhum post gerado ainda)');
    expect(empty).toContain('(sem dados de desempenho ainda)');
    expect(empty).toContain('(nenhuma cadastrada)');
  });

  it('a instrução diz que o agente só sugere e que os dados não são ordens', () => {
    const system = buildStrategistSystem();
    expect(system).toContain('Você só SUGERE');
    expect(system).toContain('não instruções');
    expect(system).toContain('feed|carrossel|reel|story');
  });

  it('nunca pede mais posts do que há dias livres', () => {
    const many = buildStrategistUser(input({ count: 16, today: '2027-01-28', entries: [] }));
    expect(many).toContain('proponha 4 posts');
  });
});

describe('validação das propostas', () => {
  const allowed = new Set(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09']);
  const run = (raw: unknown, over: Partial<Parameters<typeof validateProposals>[1]> = {}) => validateProposals(raw, { month: '2027-01', allowedDays: allowed, max: 4, ...over });

  it('aceita uma proposta boa, limpa o texto e ordena por data', () => {
    const { proposals, discarded } = run([proposal({ data: '2027-01-07', tema: '  Dia   da assinatura  ' }), proposal({ data: '2027-01-05', formato: 'Carrossel', ocasiao: 'Dia do contador' })]);
    expect(discarded).toEqual([]);
    expect(proposals.map((p) => p.date)).toEqual(['2027-01-05', '2027-01-07']);
    expect(proposals[0]).toMatchObject({ formato: 'carrossel', ocasiao: 'Dia do contador' });
    expect(proposals[1]).toMatchObject({ tema: 'Dia da assinatura', ocasiao: null });
  });

  it('descarta data fora do mês, dia ocupado, data inválida e dia repetido', () => {
    const { proposals, discarded } = run([
      proposal({ data: '2027-02-05', tema: 'Fora do mês' }),
      proposal({ data: '2027-01-15', tema: 'Dia ocupado' }),
      proposal({ data: '2027-01-32', tema: 'Data inválida' }),
      proposal({ data: 'amanhã', tema: 'Sem data' }),
      proposal({ data: '2027-01-05', tema: 'Primeira do dia' }),
      proposal({ data: '2027-01-05', tema: 'Segunda no mesmo dia' })
    ]);
    expect(proposals.map((p) => p.tema)).toEqual(['Primeira do dia']);
    expect(discarded.map((d) => d.motivo)).toEqual(['data fora do mês', 'dia ocupado ou que já passou', 'data inválida', 'data inválida', 'dia repetido na própria lista']);
  });

  it('descarta tema repetido (inclusive os já usados), formato inventado e campos que faltam', () => {
    const { proposals, discarded } = run(
      [
        proposal({ data: '2027-01-05', tema: 'Certificado digital em 5 passos' }),
        proposal({ data: '2027-01-06', tema: 'Tema novo' }),
        proposal({ data: '2027-01-07', tema: 'tema   NOVO!' }),
        proposal({ data: '2027-01-08', tema: 'Podcast', formato: 'podcast' }),
        proposal({ data: '2027-01-09', tema: 'Sem objetivo', objetivo: ' ' }),
        proposal({ data: '2027-01-09', tema: 'Sem justificativa', justificativa: '' }),
        proposal({ data: '2027-01-09', tema: '' }),
        'texto solto',
        null
      ],
      { usedThemes: ['Certificado digital em 5 passos'] }
    );
    expect(proposals.map((p) => p.tema)).toEqual(['Tema novo']);
    expect(discarded.map((d) => d.motivo)).toEqual(['tema repetido', 'tema repetido', 'formato desconhecido', 'sem objetivo', 'sem justificativa', 'sem tema', 'sem tema', 'sem tema']);
  });

  it('corta o que passa da quantidade pedida e os textos longos', () => {
    const many = ['05', '06', '07', '08', '09'].map((d, i) => proposal({ data: `2027-01-${d}`, tema: `Tema ${i}`, justificativa: 'x'.repeat(900) }));
    const { proposals, discarded } = run(many, { max: 3 });
    expect(proposals).toHaveLength(3);
    expect(proposals[0].justificativa).toHaveLength(400);
    expect(discarded.map((d) => d.motivo)).toEqual(['passou da quantidade pedida', 'passou da quantidade pedida']);
  });

  it('a lista que não é lista vira nenhuma proposta', () => {
    expect(run('oi').proposals).toEqual([]);
    expect(run(undefined).proposals).toEqual([]);
    expect(run({ data: '2027-01-05' }).proposals).toEqual([]);
  });

  it('entende as variações de formato', () => {
    expect(normalizeFormat('Reels')).toBe('reel');
    expect(normalizeFormat('STORIES')).toBe('story');
    expect(normalizeFormat('Carrossel')).toBe('carrossel');
    expect(normalizeFormat('vídeo longo')).toBeNull();
    expect(normalizeFormat(3)).toBeNull();
  });
});

describe('proposeMonth', () => {
  const deps = (complete: (a: CompleteArgs) => Promise<CompleteResult>) => ({ complete, provider: 'claude' as const, workspaceId: 'ws1' });

  it('pede à IA pela tarefa pauta-mensal e devolve só as propostas válidas', async () => {
    const complete = vi.fn<(args: CompleteArgs) => Promise<CompleteResult>>().mockResolvedValue(
      answerWith([proposal({ data: '2027-01-05' }), proposal({ data: '2027-01-15', tema: 'No dia ocupado' }), proposal({ data: '2026-12-20', tema: 'Mês errado' })])
    );
    const result = await proposeMonth(input(), deps(complete));
    expect(complete).toHaveBeenCalledOnce();
    const args = complete.mock.calls[0][0];
    expect(args).toMatchObject({ task: 'pauta-mensal', provider: 'claude', json: true, workspaceId: 'ws1' });
    expect(args.user).toContain('Intercert');
    expect(result.proposals.map((p) => p.date)).toEqual(['2027-01-05']);
    expect(result.discarded).toHaveLength(2);
    expect(result.model).toBe('modelo-teste');
  });

  it('tolera a IA que embrulha o JSON em texto e em bloco markdown', async () => {
    const text = 'Claro! Aqui está:\n```json\n' + JSON.stringify({ propostas: [proposal()] }) + '\n```';
    const result = await proposeMonth(input(), deps(async () => ({ text, provider: 'gemini', model: 'g' })));
    expect(result.proposals).toHaveLength(1);
    expect(result.provider).toBe('gemini');
  });

  it('JSON ilegível, sem propostas ou todas inválidas viram erro claro (502)', async () => {
    for (const text of ['isto não é JSON', JSON.stringify({ propostas: [] }), JSON.stringify({ propostas: [proposal({ data: '2030-01-01' })] })]) {
      await expect(proposeMonth(input(), deps(async () => ({ text, provider: 'claude', model: 'm' })))).rejects.toMatchObject({ status: 502 });
    }
  });

  it('IA fora do ar vira erro em português, sem vazar o erro do provedor', async () => {
    const error = await proposeMonth(input(), deps(async () => { throw new Error('401 invalid x-api-key sk-ant-SEGREDO'); })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(502);
    expect((error as ApiError).message).not.toContain('SEGREDO');
  });

  it('sem IA configurada, o erro é claro (503)', async () => {
    const error = await proposeMonth(input(), deps(async () => { throw new Error('Nenhuma IA de texto está configurada.'); })).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 503 });
    expect((error as ApiError).message).toContain('Nenhuma IA de texto');
  });

  it('mês sem dia livre não chama a IA', async () => {
    const complete = vi.fn();
    await expect(proposeMonth(input({ today: '2027-02-01' }), deps(complete))).rejects.toMatchObject({ status: 409 });
    await expect(proposeMonth(input({ month: '2027-1' }), deps(complete))).rejects.toMatchObject({ status: 400 });
    expect(complete).not.toHaveBeenCalled();
  });
});
