import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { agentInfo } from '@/lib/agents/roster';
import { bundleOf, NOW } from '@/lib/agents/analyst-test-data';
import {
  askAgencyHref,
  buildAnalystSystem,
  buildAnalystUser,
  explain,
  extractNumbers,
  hedgeCause,
  inventedNumber,
  isOutdated,
  latestFor,
  parseAnalysis,
  pickProvider,
  readAnalysisOutput,
  readLatest,
  REUSE_HOURS,
  runAnalyst,
  toAnalysisView,
  type AnalysisOutput,
  type AnalystDeps,
  type AnalystRepo,
  type StoredAnalysis
} from '@/lib/agents/analyst';

const bundle = bundleOf();

const GOOD = {
  resumo: 'Nos últimos 7 dias a conta publicou 3 posts, contra 1 no período anterior, e as interações subiram.',
  achados: [
    { titulo: 'Mais posts, mais interações', evidencia: 'Publicações: 3 posts (antes: 1) e 77 interações (antes: 20).', porque: 'Publicar mais pode ter ajudado a juntar mais curtidas e comentários.' },
    { titulo: 'O reel rendeu mais', evidencia: 'Em média 45 curtidas e comentários por reel.', porque: 'Pode ser que o formato em vídeo chame mais atenção do público desta conta.' }
  ],
  acoes: [{ titulo: 'Mais reels', objetivo: 'Criar dois reels sobre atendimento para esta semana', formato: 'reel' }]
};

function memoryRepo(initial: StoredAnalysis[] = []): AnalystRepo & { rows: StoredAnalysis[] } {
  const rows = [...initial];
  return {
    rows,
    async recent(_workspaceId, take) {
      return rows.slice(0, take);
    },
    async save(_workspaceId, output) {
      const stored = { id: `a${rows.length + 1}`, createdAt: new Date(output.geradaEm), output };
      rows.unshift(stored);
      return stored;
    }
  };
}

function deps(over: Partial<AnalystDeps> & { answer?: unknown; text?: string } = {}) {
  const calls: CompleteArgs[] = [];
  const complete = vi.fn(async (args: CompleteArgs): Promise<CompleteResult> => {
    calls.push(args);
    return { text: over.text ?? JSON.stringify(over.answer ?? GOOD), provider: 'gemini', model: 'modelo-teste' };
  });
  const repo = over.repo ?? memoryRepo();
  const all: AnalystDeps = { repo, complete: over.complete ?? complete, provider: over.provider === undefined ? 'gemini' : over.provider, now: over.now ?? (() => NOW) };
  return { deps: all, calls, complete, repo: repo as ReturnType<typeof memoryRepo> };
}

describe('números', () => {
  it('lê números em português: milhar, decimal, percentual, "mil" e datas', () => {
    const values = (text: string) => extractNumbers(text).map((n) => n.value);
    expect(values('1.234 seguidores e 33,3%')).toEqual([1234, 33.3]);
    expect(values('2,5 mil de alcance')).toEqual([2500]);
    expect(values('em 12/12/2026')).toEqual([12, 12, 2026]);
    expect(values('uns 1,5 milhão')).toEqual([1_500_000]);
    expect(values('sem número')).toEqual([]);
  });

  it('só aceita números que existem nos fatos (com o arredondamento certo)', () => {
    expect(inventedNumber('77 interações, +285% e 26 por post', bundle)).toBeNull();
    expect(inventedNumber('o total foi 1.200', bundle)).toBeNull();
    expect(inventedNumber('subiu 366,7%', bundle)).toBeNull(); // 366,67 arredondado
    expect(inventedNumber('alcance de 5.000', bundle)).toBe('5.000');
    expect(inventedNumber('subiu 99%', bundle)).toBe('99');
    expect(inventedNumber('1,2 mil seguidores', bundle)).toBeNull(); // 1.200
    expect(inventedNumber('3 mil seguidores', bundle)).toBe('3 mil');
  });
});

describe('hedgeCause', () => {
  it('causa afirmada vira hipótese; a que já é hipótese fica como está', () => {
    expect(hedgeCause('Porque postou mais vezes.')).toBe('Pode ter relação, mas os dados não provam a causa: postou mais vezes.');
    expect(hedgeCause('Devido ao reel, o total subiu.')).toMatch(/^Pode ter relação/);
    expect(hedgeCause('Pode ter sido por causa do reel.')).toBe('Pode ter sido por causa do reel.');
    expect(hedgeCause('Talvez porque houve mais posts.')).toBe('Talvez porque houve mais posts.');
    expect(hedgeCause('O reel teve mais curtidas que o feed.')).toBe('O reel teve mais curtidas que o feed.');
  });
});

describe('parseAnalysis: a conferência da resposta da IA', () => {
  it('aceita uma resposta boa', () => {
    const r = parseAnalysis(GOOD, bundle);
    expect(r.resumo).toContain('3 posts');
    expect(r.achados).toHaveLength(2);
    expect(r.acoes).toEqual([{ titulo: 'Mais reels', objetivo: 'Criar dois reels sobre atendimento para esta semana', formato: 'reel' }]);
    expect(r.descartados).toEqual([]);
  });

  it('número inventado na evidência descarta o achado (e só ele)', () => {
    const r = parseAnalysis({ ...GOOD, achados: [{ ...GOOD.achados[0], evidencia: 'O alcance chegou a 5.000 pessoas.' }, GOOD.achados[1]] }, bundle);
    expect(r.achados.map((a) => a.titulo)).toEqual(['O reel rendeu mais']);
    expect(r.descartados[0].motivo).toContain('5.000');
  });

  it('número inventado no título ou no "porque" também descarta', () => {
    const r = parseAnalysis({ achados: [{ titulo: 'Alcance 63% maior', evidencia: '3 posts', porque: 'Pode ter sido o reel.' }, { titulo: 'Seguidores', evidencia: '1.200 seguidores', porque: 'Pode ter crescido 900 por mês.' }] }, bundle);
    expect(r.achados).toEqual([]);
    expect(r.descartados).toHaveLength(2);
  });

  it('resumo com número inventado vira nulo (a explicação cai no resumo dos fatos)', () => {
    expect(parseAnalysis({ ...GOOD, resumo: 'A conta ganhou 800 seguidores.' }, bundle).resumo).toBeNull();
  });

  it('no máximo 5 achados e 3 ações; o resto é descartado', () => {
    const achados = Array.from({ length: 8 }, (_, i) => ({ titulo: `Achado ${i}`, evidencia: '3 posts', porque: 'Pode ter sido o reel.' }));
    const acoes = Array.from({ length: 6 }, (_, i) => ({ titulo: `Ação ${i}`, objetivo: `Criar o post número ${i}`, formato: 'feed' }));
    const r = parseAnalysis({ resumo: 'ok', achados, acoes }, bundle);
    expect(r.achados).toHaveLength(5);
    expect(r.acoes).toHaveLength(3);
    expect(r.descartados).toHaveLength(6);
  });

  it('ação sem objetivo, com objetivo longo ou repetida é descartada; formato desconhecido vira nulo', () => {
    const r = parseAnalysis(
      {
        acoes: [
          { titulo: 'Sem objetivo', objetivo: '  ' },
          { titulo: 'Longa', objetivo: 'a'.repeat(201) },
          { titulo: 'Boa', objetivo: 'Retomar a frequência de posts', formato: 'tiktok' },
          { titulo: 'Repetida', objetivo: 'retomar a frequência de posts' },
          { objetivo: 'Sem título' }
        ]
      },
      bundle
    );
    expect(r.acoes).toEqual([{ titulo: 'Boa', objetivo: 'Retomar a frequência de posts', formato: null }]);
    expect(r.descartados.map((d) => d.motivo)).toEqual(['ação sem objetivo', 'objetivo longo demais', 'ação repetida', 'ação sem título']);
  });

  it('achado incompleto é descartado e causa afirmada vira hipótese', () => {
    const r = parseAnalysis({ achados: [{ titulo: 'Sem porquê', evidencia: '3 posts', porque: '' }, { titulo: 'Causa', evidencia: '3 posts', porque: 'Porque o reel foi publicado.' }] }, bundle);
    expect(r.achados).toHaveLength(1);
    expect(r.achados[0].porque).toMatch(/^Pode ter relação/);
  });

  it('lixo no lugar do JSON não quebra', () => {
    for (const raw of [null, 'texto', [], 7, { achados: 'x', acoes: 3 }]) {
      expect(parseAnalysis(raw, bundle)).toMatchObject({ resumo: null, achados: [], acoes: [] });
    }
  });
});

describe('o que vai para a IA', () => {
  it('só os fatos: nada de nome da conta, segredo ou e-mail; com as regras de "pode ter" e "sem dado"', () => {
    const user = buildAnalystUser(bundle);
    expect(user).toContain('PERÍODO ANALISADO: 10/12 a 16/12 (7 dias), comparado com os 7 dias antes (03/12 a 09/12)');
    expect(user).toContain('[publicacoes] Publicações: 3 posts');
    expect(user).toContain('[alcance] Alcance da conta: sem dado');
    expect(user).not.toContain('empresa.exemplo');
    expect(user).not.toContain('contato@empresa');
    const system = buildAnalystSystem();
    expect(system).toContain('pode ter');
    expect(system).toContain('sem dado');
    expect(system).toContain('Nunca diga que algo foi publicado, agendado ou aprovado');
    expect(system).toContain('culpar o dono');
  });
});

describe('explain', () => {
  it('IA boa: análise completa, tarefa analise-resultados, provedor e modelo guardados', async () => {
    const d = deps();
    const out = await explain(bundle, d.deps, 'ws-1', NOW.toISOString());
    expect(out).toMatchObject({ parcial: false, motivoParcial: null, descartados: 0, ia: { provider: 'gemini', model: 'modelo-teste' } });
    expect(out.achados).toHaveLength(2);
    expect(out.fatos).toHaveLength(bundle.fatos.length);
    expect(d.calls).toHaveLength(1);
    expect(d.calls[0]).toMatchObject({ task: 'analise-resultados', provider: 'gemini', json: true, workspaceId: 'ws-1' });
  });

  it('sem IA configurada: análise parcial só com os fatos em frases, sem chamar nada', async () => {
    const d = deps({ provider: null });
    const out = await explain(bundle, d.deps, 'ws-1', NOW.toISOString());
    expect(d.complete).not.toHaveBeenCalled();
    expect(out).toMatchObject({ parcial: true, achados: [], acoes: [], ia: null });
    expect(out.motivoParcial).toContain('Nenhuma IA');
    expect(out.resumo).toContain('Publicações: 3 posts');
    expect(out.resumo).toContain('sem dado');
  });

  it('IA com JSON inválido: parcial, e o texto bruto não vai para a saída', async () => {
    const d = deps({ text: 'Claro! Aqui vai: não é JSON' });
    const out = await explain(bundle, d.deps, 'ws-1', NOW.toISOString());
    expect(out).toMatchObject({ parcial: true, achados: [], ia: { provider: 'gemini' } });
    expect(JSON.stringify(out)).not.toContain('Claro!');
  });

  it('IA que inventa número em tudo: parcial, nada inventado sobrevive', async () => {
    const d = deps({ answer: { resumo: 'Alcance de 9.999.', achados: [{ titulo: 'x', evidencia: '9.999 pessoas', porque: 'Pode ter sido sorte.' }], acoes: [] } });
    const out = await explain(bundle, d.deps, 'ws-1', NOW.toISOString());
    expect(out.parcial).toBe(true);
    expect(out.descartados).toBe(2);
    expect(JSON.stringify(out)).not.toContain('9.999');
  });

  it('resumo inventado mas achados bons: mantém os achados e troca o resumo pelo dos fatos, marcando parcial', async () => {
    const d = deps({ answer: { ...GOOD, resumo: 'A conta ganhou 800 seguidores.' } });
    const out = await explain(bundle, d.deps, 'ws-1', NOW.toISOString());
    expect(out.parcial).toBe(true);
    expect(out.achados).toHaveLength(2);
    expect(out.resumo).toContain('De 10/12 a 16/12');
    expect(out.motivoParcial).toContain('resumo');
  });

  it('a IA falha: parcial sem o texto do erro (que pode ter chave); erro de ApiError (teto diário) mostra a mensagem', async () => {
    const boom = deps({ complete: async () => { throw new Error('401 com a chave sk-SEGREDO-123'); } });
    const out = await explain(bundle, boom.deps, 'ws-1', NOW.toISOString());
    expect(out.parcial).toBe(true);
    expect(JSON.stringify(out)).not.toContain('SEGREDO');
    const budget = deps({ complete: async () => { throw new ApiError('O teto diário de gasto com IA foi alcançado.', 429); } });
    expect((await explain(bundle, budget.deps, 'ws-1', NOW.toISOString())).motivoParcial).toBe('O teto diário de gasto com IA foi alcançado.');
  });

  it('sem números suficientes: parcial sem gastar IA', async () => {
    const empty = bundleOf([], '7d', []);
    const d = deps();
    const out = await explain(empty, d.deps, 'ws-1', NOW.toISOString());
    expect(d.complete).not.toHaveBeenCalled();
    expect(out.parcial).toBe(true);
    expect(out.resumo).toContain('Ainda não há números suficientes');
  });
});

describe('runAnalyst: guardar e reaproveitar', () => {
  const load = (b = bundle) => vi.fn(async () => b);

  it('grava a análise e devolve a visão com o id', async () => {
    const d = deps();
    const result = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, d.deps);
    expect(result.reaproveitada).toBe(false);
    expect(result.analise.id).toBe('a1');
    expect(d.repo.rows).toHaveLength(1);
    expect(d.repo.rows[0].output.periodo).toMatchObject({ id: '7d', desde: '2026-12-10', ate: '2026-12-16' });
  });

  it('reaproveita a análise do mesmo período feita há menos de 6 horas, sem ler dados nem chamar a IA', async () => {
    const d = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, d.deps);
    const loadAgain = load();
    const again = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: loadAgain }, { ...d.deps, now: () => new Date(NOW.getTime() + (REUSE_HOURS * 60 - 1) * 60_000) });
    expect(again.reaproveitada).toBe(true);
    expect(again.analise.id).toBe('a1');
    expect(loadAgain).not.toHaveBeenCalled();
    expect(d.complete).toHaveBeenCalledTimes(1);
    expect(d.repo.rows).toHaveLength(1);
  });

  it('com 6 horas ou mais, faz uma nova', async () => {
    const d = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, d.deps);
    const later = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, { ...d.deps, now: () => new Date(NOW.getTime() + REUSE_HOURS * 3_600_000) });
    expect(later.reaproveitada).toBe(false);
    expect(d.repo.rows).toHaveLength(2);
  });

  it('"Atualizar análise" (forcar) refaz mesmo sendo recente', async () => {
    const d = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, d.deps);
    const forced = await runAnalyst({ workspaceId: 'ws-1', period: '7d', forcar: true, loadFacts: load() }, d.deps);
    expect(forced.reaproveitada).toBe(false);
    expect(d.complete).toHaveBeenCalledTimes(2);
  });

  it('outro período não reaproveita; análise parcial nunca é reaproveitada; a janela mudou (virou o dia) também não', async () => {
    const d = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, d.deps);
    const other = await runAnalyst({ workspaceId: 'ws-1', period: '30d', loadFacts: load(bundleOf(undefined, '30d')) }, d.deps);
    expect(other.reaproveitada).toBe(false);

    const noAi = deps({ provider: null });
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, noAi.deps);
    const retry = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, noAi.deps);
    expect(retry.reaproveitada).toBe(false);
    expect(noAi.repo.rows).toHaveLength(2);

    const next = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load() }, next.deps);
    // 5 horas depois, mas já é outro dia em São Paulo (02h de 18/12): a janela andou
    const nextDay = new Date('2026-12-18T05:00:00Z');
    const sameWindowNextDay = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: load(bundleOf()) }, { ...next.deps, now: () => nextDay });
    expect(sameWindowNextDay.reaproveitada).toBe(false);
  });

  it('erro ao ler os fatos (conta desconectada) sobe sem gravar nada', async () => {
    const d = deps();
    await expect(runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: async () => { throw new ApiError('Conecte o Instagram.', 409); } }, d.deps)).rejects.toMatchObject({ status: 409 });
    expect(d.repo.rows).toHaveLength(0);
  });
});

describe('leitura da última análise', () => {
  it('devolve a mais nova do período, ou da janela exata, e diz se o período já andou', async () => {
    const d = deps();
    await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: async () => bundle }, d.deps);
    const latest = await readLatest(d.repo, 'ws-1', { periodo: '7d' }, '2026-12-17');
    expect(latest.analise?.id).toBe('a1');
    expect(latest.desatualizada).toBe(false);
    expect((await readLatest(d.repo, 'ws-1', { periodo: '7d' }, '2026-12-19')).desatualizada).toBe(true);
    expect((await readLatest(d.repo, 'ws-1', { periodo: '30d' }, '2026-12-17')).analise).toBeNull();
    expect((await readLatest(d.repo, 'ws-1', { desde: '2026-12-10', ate: '2026-12-16' }, '2026-12-17')).analise?.id).toBe('a1');
    expect((await readLatest(d.repo, 'ws-1', { desde: '2026-12-01', ate: '2026-12-07' }, '2026-12-17')).analise).toBeNull();
    expect(isOutdated(d.repo.rows[0].output, '2026-12-17')).toBe(false);
    expect(latestFor([], { periodo: '7d' })).toBeNull();
  });
});

describe('o que é guardado', () => {
  it('lê de volta o que gravou e recusa o que não tem a forma', async () => {
    const d = deps();
    const result = await runAnalyst({ workspaceId: 'ws-1', period: '7d', loadFacts: async () => bundle }, d.deps);
    const back = readAnalysisOutput(JSON.parse(JSON.stringify(d.repo.rows[0].output)));
    expect(back).toEqual(d.repo.rows[0].output);
    expect(toAnalysisView(d.repo.rows[0]).id).toBe(result.analise.id);
    for (const bad of [null, 'x', {}, { periodo: { id: '7d' } }, { ...(back as AnalysisOutput), geradaEm: 'ontem' }, { ...(back as AnalysisOutput), parcial: 'sim' }]) {
      expect(readAnalysisOutput(bad)).toBeNull();
    }
  });
});

describe('Pedir à agência', () => {
  it('leva a /pedidos com o objetivo e o formato preenchidos; não cria pedido', () => {
    expect(askAgencyHref({ objetivo: 'Criar dois reels sobre atendimento', formato: 'reel' })).toBe('/pedidos?objetivo=Criar+dois+reels+sobre+atendimento&formato=reel');
    expect(askAgencyHref({ objetivo: 'Retomar a frequência', formato: null })).toBe('/pedidos?objetivo=Retomar+a+frequ%C3%AAncia');
  });
});

describe('escolha da IA e elenco', () => {
  it('usa a mais barata configurada; nenhuma configurada é nulo', () => {
    expect(pickProvider({ gemini: false, openai: true, claude: true })).toBe('openai');
    expect(pickProvider({ gemini: true, openai: true, claude: true })).toBe('gemini');
    expect(pickProvider({ gemini: false, openai: false, claude: false })).toBeNull();
  });

  it('o Analista já trabalha na equipe e usa a tarefa analise-resultados', () => {
    expect(agentInfo('analista')).toMatchObject({ situacao: 'ativo', tarefasIa: ['analise-resultados'] });
  });
});
