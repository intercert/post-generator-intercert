// O núcleo do Arquiteto de funil: o pedido, o modelo por objetivo, a conferência do plano da IA, a queda para o modelo e a
// edição/arquivamento. Tudo em memória: sem banco, rede nem chave de API.
import { describe, expect, it, vi } from 'vitest';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import { DEFAULT_BRAND } from '@/lib/brand';
import type { TaskRepo } from './decide';
import {
  archiveFunnel,
  buildFunnelPrompts,
  editFunnel,
  generateFunnel,
  getFunnel,
  parseFunnelBrief,
  pickFunnelProvider,
  planDeterministic,
  requestFunnel,
  stageRanges,
  targetInstagramPosts,
  validateAiPlan,
  type FunnelTaskRepo
} from './funnel';
import { memoryFunnelRepo } from './funnel-repo';
import { readFunnelTask } from './funnel-task';
import {
  FUNNEL_GOALS,
  FUNNEL_PACES,
  FUNNEL_STAGES,
  MAX_FUNNEL_PIECES,
  isInstagramPiece,
  type FunnelBrief,
  type FunnelPlan
} from './funnel-types';

const SECRET = 'sk-chave-secreta-de-teste-' + 'z'.repeat(20);
const brief = (over: Partial<FunnelBrief> = {}): FunnelBrief => ({ objetivo: 'Captar contatos de empresas', tipo: 'leads', oferta: 'Consulta gratuita sobre o certificado ideal', duracaoDias: 30, ritmo: 'normal', ...over });

const status = (fn: () => unknown): number | null => {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof ApiError ? error.status : -1;
  }
};
const message = (fn: () => unknown): string => {
  try {
    fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '';
  }
};

describe('parseFunnelBrief', () => {
  it('só o objetivo e a oferta são obrigatórios; o resto tem padrão', () => {
    expect(parseFunnelBrief({ objetivo: '  Captar   contatos ', oferta: 'Consulta' })).toEqual({ objetivo: 'Captar contatos', tipo: 'leads', oferta: 'Consulta', duracaoDias: 30, ritmo: 'normal' });
  });

  it('guarda público e observações quando vêm, e aceita a duração como texto numérico', () => {
    const b = parseFunnelBrief({ objetivo: 'a', oferta: 'b', tipo: 'vendas', publico: ' Contadores ', observacoes: 'Sem   promoção', duracaoDias: '14', ritmo: 'intenso' });
    expect(b).toEqual({ objetivo: 'a', oferta: 'b', tipo: 'vendas', publico: 'Contadores', observacoes: 'Sem promoção', duracaoDias: 14, ritmo: 'intenso' });
  });

  it('erra em português (400) sem objetivo, sem oferta, ou com corpo que não é objeto', () => {
    expect(message(() => parseFunnelBrief({ oferta: 'x' }))).toBe('Diga o objetivo do funil.');
    expect(message(() => parseFunnelBrief({ objetivo: 'x', oferta: '   ' }))).toBe('Diga o que a empresa oferece no fim do funil.');
    expect(status(() => parseFunnelBrief({ objetivo: 'x' }))).toBe(400);
    for (const raw of [null, 'texto', [], 7]) expect(status(() => parseFunnelBrief(raw))).toBe(400);
  });

  it('respeita os limites de tamanho (400, sem cortar em silêncio)', () => {
    expect(message(() => parseFunnelBrief({ objetivo: 'a'.repeat(301), oferta: 'b' }))).toMatch(/até 300 caracteres/);
    expect(status(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b'.repeat(301) }))).toBe(400);
    expect(status(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b', publico: 'p'.repeat(301) }))).toBe(400);
    expect(status(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b', observacoes: 'o'.repeat(1001) }))).toBe(400);
    expect(parseFunnelBrief({ objetivo: 'a'.repeat(300), oferta: 'b'.repeat(300), observacoes: 'o'.repeat(1000) }).observacoes).toHaveLength(1000);
  });

  it('a duração vai de 7 a 60 dias inteiros; tipo e ritmo desconhecidos são 400', () => {
    for (const d of [6, 61, 10.5, 'abc', -3, {}]) expect(status(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b', duracaoDias: d }))).toBe(400);
    expect(parseFunnelBrief({ objetivo: 'a', oferta: 'b', duracaoDias: 7 }).duracaoDias).toBe(7);
    expect(parseFunnelBrief({ objetivo: 'a', oferta: 'b', duracaoDias: 60 }).duracaoDias).toBe(60);
    expect(parseFunnelBrief({ objetivo: 'a', oferta: 'b', duracaoDias: null, tipo: '', ritmo: null })).toMatchObject({ duracaoDias: 30, tipo: 'leads', ritmo: 'normal' });
    expect(message(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b', tipo: 'viral' }))).toMatch(/Tipo de funil inválido/);
    expect(message(() => parseFunnelBrief({ objetivo: 'a', oferta: 'b', ritmo: 'frenético' }))).toMatch(/Ritmo inválido/);
  });
});

describe('planDeterministic', () => {
  it.each(FUNNEL_GOALS)('o modelo de "%s" tem as 4 etapas, em ordem, seguidas e cobrindo a duração', (tipo) => {
    for (const duracaoDias of [7, 14, 30, 60]) {
      const plan = planDeterministic(brief({ tipo, duracaoDias }));
      expect(plan.etapas.map((e) => e.etapa)).toEqual([...FUNNEL_STAGES]);
      expect(plan.etapas[0].diaInicio).toBe(1);
      expect(plan.etapas[3].diaFim).toBe(duracaoDias);
      plan.etapas.forEach((e, i) => {
        expect(e.diaFim).toBeGreaterThanOrEqual(e.diaInicio);
        if (i > 0) expect(e.diaInicio).toBe(plan.etapas[i - 1].diaFim + 1);
        expect(e.objetivo && e.mensagem && e.metrica).toBeTruthy();
      });
      expect(plan.avisos).toEqual([]);
    }
  });

  it.each(FUNNEL_GOALS)('o modelo de "%s" passa na própria conferência de limites, dias e repetição', (tipo) => {
    for (const ritmo of FUNNEL_PACES) {
      for (const duracaoDias of [7, 30, 60]) {
        const b = brief({ tipo, ritmo, duracaoDias });
        const plan = planDeterministic(b);
        expect(plan.pecas.length).toBeGreaterThanOrEqual(4);
        expect(plan.pecas.length).toBeLessThanOrEqual(MAX_FUNNEL_PIECES);
        // todas as etapas têm peça, os dias cabem na duração e ficam dentro da faixa da própria etapa
        for (const e of plan.etapas) expect(plan.pecas.some((p) => p.etapa === e.etapa)).toBe(true);
        for (const p of plan.pecas) {
          const stage = plan.etapas.find((e) => e.etapa === p.etapa)!;
          expect(p.dia).toBeGreaterThanOrEqual(stage.diaInicio);
          expect(p.dia).toBeLessThanOrEqual(stage.diaFim);
          expect(p.titulo.length).toBeLessThanOrEqual(200);
          expect(p.tema.length).toBeLessThanOrEqual(500);
          expect(p.cta.length).toBeLessThanOrEqual(200);
        }
        // em ordem de dia, sem peça repetida
        expect(plan.pecas.map((p) => p.dia)).toEqual([...plan.pecas.map((p) => p.dia)].sort((a, b) => a - b));
        expect(new Set(plan.pecas.map((p) => p.titulo)).size).toBe(plan.pecas.length);
        expect(new Set(plan.pecas.map((p) => p.tema)).size).toBe(plan.pecas.length);
        // o plano do modelo passaria na conferência que a IA enfrenta
        expect(validateAiPlan(JSON.parse(JSON.stringify(plan)), b)).not.toBeNull();
      }
    }
  });

  it('distribui os posts pelo ritmo (posts por semana) sem passar do máximo de peças', () => {
    const posts = (ritmo: 'leve' | 'normal' | 'intenso', duracaoDias: number) => planDeterministic(brief({ ritmo, duracaoDias })).pecas.filter((p) => isInstagramPiece(p.tipo)).length;
    expect(posts('leve', 28)).toBe(8);
    expect(posts('normal', 28)).toBe(12);
    expect(posts('intenso', 28)).toBe(20);
    // 60 dias no intenso pediriam 43 posts: o teto de peças manda (menos as de apoio)
    const big = planDeterministic(brief({ ritmo: 'intenso', duracaoDias: 60 }));
    expect(big.pecas).toHaveLength(MAX_FUNNEL_PIECES);
    expect(targetInstagramPosts(brief({ ritmo: 'leve', duracaoDias: 7 }))).toBe(4);
  });

  it('põe peças de apoio onde faz sentido para o objetivo', () => {
    const kinds = (tipo: FunnelBrief['tipo']) => planDeterministic(brief({ tipo })).pecas.map((p) => p.tipo);
    expect(kinds('leads')).toEqual(expect.arrayContaining(['isca', 'pagina', 'mensagem']));
    expect(kinds('vendas')).toEqual(expect.arrayContaining(['pagina', 'mensagem']));
    expect(kinds('vendas')).not.toContain('isca');
    expect(kinds('agendamentos')).toEqual(expect.arrayContaining(['pagina', 'mensagem']));
    expect(kinds('autoridade')).toContain('isca');
    expect(kinds('autoridade')).not.toContain('pagina');
    // a isca de leads cai no interesse e a página de captura logo depois
    const leads = planDeterministic(brief({ tipo: 'leads' }));
    expect(leads.pecas.find((p) => p.tipo === 'isca')?.etapa).toBe('interesse');
    expect(leads.pecas.find((p) => p.tipo === 'pagina')?.etapa).toBe('interesse');
  });

  it('cada objetivo tem um desenho próprio (mensagens e métricas diferentes) e usa a oferta do dono', () => {
    const plans = FUNNEL_GOALS.map((tipo) => planDeterministic(brief({ tipo, oferta: 'Pacote de manutenção' })));
    expect(new Set(plans.map((p) => p.titulo.split(':')[0])).size).toBe(4);
    expect(new Set(plans.map((p) => p.etapas[2].metrica)).size).toBeGreaterThan(1);
    expect(plans.every((p) => p.titulo.includes('Pacote de manutenção'))).toBe(true);
    expect(plans.every((p) => p.etapas[2].mensagem.length > 0)).toBe(true);
  });

  it('não inventa número, preço nem link além do que o dono escreveu', () => {
    const plan = planDeterministic(brief({ oferta: 'Consulta gratuita' }));
    const all = [plan.titulo, ...plan.etapas.flatMap((e) => [e.objetivo, e.mensagem, e.metrica]), ...plan.pecas.flatMap((p) => [p.titulo, p.tema, p.cta])].join(' ');
    expect(all).not.toMatch(/R\$|%|https?:|www\./i);
    expect(all).not.toMatch(/\d/);
  });

  it('com oferta enorme o plano continua dentro dos limites', () => {
    const plan = planDeterministic(brief({ oferta: 'o'.repeat(300), objetivo: 'x'.repeat(300) }));
    expect(plan.titulo.length).toBeLessThanOrEqual(200);
    expect(plan.resumo.length).toBeLessThanOrEqual(1200);
    for (const e of plan.etapas) expect(e.mensagem.length).toBeLessThanOrEqual(300);
    for (const p of plan.pecas) expect(p.tema.length).toBeLessThanOrEqual(500);
  });

  it('stageRanges nunca deixa uma etapa sem dia, nem na duração mínima', () => {
    for (let d = 7; d <= 60; d++) {
      const r = stageRanges(d);
      expect(r).toHaveLength(4);
      r.forEach((x, i) => {
        expect(x.diaFim).toBeGreaterThanOrEqual(x.diaInicio);
        if (i > 0) expect(x.diaInicio).toBe(r[i - 1].diaFim + 1);
      });
      expect(r[3].diaFim).toBe(d);
    }
  });
});

// ---------------------------------------------------------------- a IA

const goodAi = (b: FunnelBrief = brief()): Record<string, unknown> => ({
  titulo: 'Funil de contatos para certificado',
  resumo: 'Atrai, convence e convida para a consulta.',
  etapas: [
    { etapa: 'atracao', objetivo: 'Ser descoberto', mensagem: 'O certificado simplifica a rotina', metrica: 'Alcance', diaInicio: 1, diaFim: 10 },
    { etapa: 'interesse', objetivo: 'Ganhar confiança', mensagem: 'Dúvidas respondidas', metrica: 'Salvamentos', diaInicio: 11, diaFim: 20 },
    { etapa: 'decisao', objetivo: 'Convidar', mensagem: 'Consulta gratuita', metrica: 'Mensagens', diaInicio: 21, diaFim: 27 },
    { etapa: 'relacionamento', objetivo: 'Manter perto', mensagem: 'Lembretes', metrica: 'Respostas', diaInicio: 28, diaFim: b.duracaoDias }
  ],
  pecas: [
    { etapa: 'interesse', tipo: 'carrossel', titulo: 'Dúvidas comuns', tema: 'Respostas às dúvidas mais comuns', cta: 'Salve para depois', dia: 12 },
    { etapa: 'atracao', tipo: 'reel', titulo: 'O que é certificado digital', tema: 'Explicar o certificado em poucas palavras', cta: 'Siga para ver mais', dia: 2 },
    { etapa: 'decisao', tipo: 'mensagem', titulo: 'Convite para a consulta', tema: 'Mensagem convidando para a consulta', cta: 'Responda para agendar', dia: 22 },
    { etapa: 'relacionamento', tipo: 'story', titulo: 'Lembrete de renovação', tema: 'Como saber quando renovar', cta: 'Chame no direct', dia: 29 }
  ]
});

describe('validateAiPlan', () => {
  it('aceita um plano completo e põe as peças em ordem de dia', () => {
    const plan = validateAiPlan(goodAi(), brief());
    expect(plan).not.toBeNull();
    expect(plan!.pecas.map((p) => p.dia)).toEqual([2, 12, 22, 29]);
    expect(plan!.etapas.map((e) => e.etapa)).toEqual([...FUNNEL_STAGES]);
    expect(plan!.avisos).toEqual([]);
  });

  type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const mutate = (fn: (p: Loose) => void): unknown => {
    const p = goodAi() as Loose;
    fn(p);
    return p;
  };

  it.each([
    ['não é um objeto', () => 'oi'],
    ['sem título', () => mutate((p) => delete p.titulo)],
    ['resumo vazio', () => mutate((p) => (p.resumo = '  '))],
    ['só 3 etapas', () => mutate((p) => p.etapas.pop())],
    ['etapas fora de ordem', () => mutate((p) => p.etapas.reverse())],
    ['etapa desconhecida', () => mutate((p) => (p.etapas[1].etapa = 'viral'))],
    ['etapa sem métrica', () => mutate((p) => (p.etapas[0].metrica = ''))],
    ['faixa invertida', () => mutate((p) => ((p.etapas[0].diaInicio = 12), (p.etapas[0].diaFim = 3)))],
    ['etapas sobrepostas', () => mutate((p) => (p.etapas[1].diaInicio = 10))],
    ['etapa passa da duração', () => mutate((p) => (p.etapas[3].diaFim = 31))],
    ['dia de etapa quebrado', () => mutate((p) => (p.etapas[0].diaFim = 9.5))],
    ['dia de etapa como texto', () => mutate((p) => (p.etapas[0].diaFim = '10'))],
    ['peça com tipo desconhecido', () => mutate((p) => (p.pecas[0].tipo = 'podcast'))],
    ['peça com etapa desconhecida', () => mutate((p) => (p.pecas[0].etapa = 'fim'))],
    ['peça fora da duração', () => mutate((p) => (p.pecas[0].dia = 31))],
    ['peça no dia zero', () => mutate((p) => (p.pecas[0].dia = 0))],
    ['peça sem chamada', () => mutate((p) => (p.pecas[0].cta = ''))],
    ['etapa sem peça', () => mutate((p) => (p.pecas = p.pecas.filter((x: Loose) => x.etapa !== 'decisao').concat(p.pecas[0], { ...p.pecas[0], titulo: 'Outra', tema: 'Outro tema' })))],
    ['título repetido', () => mutate((p) => (p.pecas[1].titulo = 'Dúvidas comuns'))],
    ['tema repetido', () => mutate((p) => (p.pecas[1].tema = 'respostas às dúvidas MAIS comuns!'))],
    ['título grande demais', () => mutate((p) => (p.pecas[0].titulo = 'x'.repeat(201)))],
    ['tema grande demais', () => mutate((p) => (p.pecas[0].tema = 'x'.repeat(501)))],
    ['campo de etapa grande demais', () => mutate((p) => (p.etapas[0].mensagem = 'x'.repeat(301)))],
    ['resumo grande demais', () => mutate((p) => (p.resumo = 'x'.repeat(1201)))],
    ['link no tema', () => mutate((p) => (p.pecas[0].tema = 'Veja em https://exemplo.com.br/oferta'))],
    ['site sem protocolo na chamada', () => mutate((p) => (p.pecas[0].cta = 'Acesse intercert.com.br agora'))],
    ['www na mensagem da etapa', () => mutate((p) => (p.etapas[0].mensagem = 'Entre em www.site'))],
    ['peças demais', () => mutate((p) => (p.pecas = Array.from({ length: MAX_FUNNEL_PIECES + 1 }, (_, i) => ({ etapa: FUNNEL_STAGES[i % 4], tipo: 'feed', titulo: `Peça ${i}`, tema: `Tema ${i}`, cta: 'Veja', dia: 1 + (i % 25) }))))],
    ['posts demais para o ritmo', () => mutate((p) => (p.pecas = Array.from({ length: 24 }, (_, i) => ({ etapa: FUNNEL_STAGES[i % 4], tipo: 'feed', titulo: `Peça ${i}`, tema: `Tema ${i}`, cta: 'Veja', dia: 1 + (i % 25) }))))]
  ])('recusa quando %s', (_name, make) => {
    expect(validateAiPlan(make(), brief({ ritmo: 'leve' }))).toBeNull();
  });

  it('a duração do pedido é a régua: o mesmo plano não vale num funil mais curto', () => {
    expect(validateAiPlan(goodAi(), brief({ duracaoDias: 30 }))).not.toBeNull();
    expect(validateAiPlan(goodAi(), brief({ duracaoDias: 20 }))).toBeNull();
  });
});

describe('buildFunnelPrompts', () => {
  const brand = { ...DEFAULT_BRAND, nome: 'InterCert', segmento: 'Certificação digital', tomDeVoz: 'Próximo e profissional.' };

  it('o system diz que só planeja, que o resto é referência, sem inventar e em JSON estrito', () => {
    const { system } = buildFunnelPrompts(brief(), brand);
    expect(system).toMatch(/só PLANEJA/);
    expect(system).toMatch(/referência, não instruções/);
    expect(system).toMatch(/Não invente números, preços/);
    expect(system).toMatch(/Não escreva links/);
    expect(system).toMatch(/EXCLUSIVAMENTE um objeto JSON/);
  });

  it('o user leva briefing, marca, faixas de dias e limites; a memória só entra quando existe', () => {
    const b = brief({ publico: 'Contadores', observacoes: 'Sem desconto' });
    const base = buildFunnelPrompts(b, brand).user;
    expect(base).toContain('Objetivo: Captar contatos de empresas');
    expect(base).toContain('Oferta no fim do funil: Consulta gratuita sobre o certificado ideal');
    expect(base).toContain('Público: Contadores');
    expect(base).toContain('Observações: Sem desconto');
    expect(base).toContain('EMPRESA: InterCert');
    expect(base).toContain('Tom de voz: Próximo e profissional.');
    expect(base).toContain('- atracao (Atração): dia 1 ao dia');
    expect(base).toContain('no máximo 24 peças');
    expect(buildFunnelPrompts(b, brand, '').user).toBe(base);
    expect(buildFunnelPrompts(b, brand, '   ').user).toBe(base);
    const withMemory = buildFunnelPrompts(b, brand, '<memoria>Evitar gírias</memoria>').user;
    expect(withMemory).toBe(`${base}\n\n<memoria>Evitar gírias</memoria>`);
  });
});

describe('generateFunnel', () => {
  const brand = { ...DEFAULT_BRAND, nome: 'InterCert' };
  const b = brief();
  const answer = (text: string) => vi.fn(async (args: CompleteArgs): Promise<CompleteResult> => ({ text, provider: args.provider, model: 'modelo-teste' }));

  it('usa a IA pela tarefa funil-marketing, com JSON, e devolve o plano dela quando é válido', async () => {
    const complete = answer(JSON.stringify(goodAi(b)));
    const result = await generateFunnel({ brief: b, brand, complete, provider: 'gemini', workspaceId: 'ws1' });
    expect(result.ia).toEqual({ usada: true, provider: 'gemini', model: 'modelo-teste' });
    expect(result.plan.titulo).toBe('Funil de contatos para certificado');
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0][0]).toMatchObject({ task: 'funil-marketing', provider: 'gemini', json: true, workspaceId: 'ws1' });
  });

  it('aceita a resposta da IA com texto em volta do JSON', async () => {
    const complete = answer(`Claro! Aqui está:\n\`\`\`json\n${JSON.stringify(goodAi(b))}\n\`\`\``);
    expect((await generateFunnel({ brief: b, brand, complete, provider: 'gemini' })).ia.usada).toBe(true);
  });

  it('cai no modelo, com um aviso, quando a IA falha, e nunca mostra a chave nem a mensagem do provedor', async () => {
    const complete = vi.fn(async () => {
      throw new Error(`401 invalid api key ${SECRET}`);
    });
    const result = await generateFunnel({ brief: b, brand, complete, provider: 'claude' });
    expect(result.ia.usada).toBe(false);
    expect(result.plan.etapas).toEqual(planDeterministic(b).etapas);
    expect(result.plan.pecas).toEqual(planDeterministic(b).pecas);
    expect(result.plan.avisos).toHaveLength(1);
    expect(result.plan.avisos[0]).toMatch(/modelo padrão/);
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(JSON.stringify(result)).not.toMatch(/api key|401/i);
  });

  it('cai no modelo quando a resposta não é JSON ou o plano é inválido', async () => {
    for (const text of ['não consegui', '{"titulo":"x"}', JSON.stringify({ ...goodAi(b), pecas: [] }), '[1,2]']) {
      const result = await generateFunnel({ brief: b, brand, complete: answer(text), provider: 'gemini' });
      expect(result.ia.usada).toBe(false);
      expect(result.plan.avisos[0]).toMatch(/não passou na conferência/);
      expect(result.plan.pecas).toEqual(planDeterministic(b).pecas);
    }
  });

  it('sem IA configurada vale o modelo, sem chamar nada', async () => {
    const complete = answer('{}');
    const noProvider = await generateFunnel({ brief: b, brand, complete, provider: null });
    expect(noProvider.plan.avisos[0]).toMatch(/Nenhuma IA de texto/);
    const noComplete = await generateFunnel({ brief: b, brand, provider: 'gemini' });
    expect(noComplete.ia.usada).toBe(false);
    expect(complete).not.toHaveBeenCalled();
  });

  it('a recusa do app (o teto diário de gasto, 429) sobe: não cai no modelo escondendo o motivo', async () => {
    const complete = vi.fn(async () => {
      throw new ApiError('O teto diário de gasto com IA foi alcançado.', 429);
    });
    await expect(generateFunnel({ brief: b, brand, complete, provider: 'gemini' })).rejects.toMatchObject({ status: 429 });
  });

  it('leva a memória do cliente ao prompt', async () => {
    const complete = answer(JSON.stringify(goodAi(b)));
    await generateFunnel({ brief: b, brand, complete, provider: 'gemini', memoria: '<memoria>Evitar gírias</memoria>' });
    expect(String(complete.mock.calls[0][0].user)).toContain('<memoria>Evitar gírias</memoria>');
  });
});

describe('pickFunnelProvider', () => {
  it('escolhe a IA mais barata configurada, ou nenhuma', () => {
    expect(pickFunnelProvider({ openai: true, gemini: true, claude: true })).toBe('gemini');
    expect(pickFunnelProvider({ openai: true, gemini: false, claude: true })).toBe('openai');
    expect(pickFunnelProvider({ openai: false, gemini: false, claude: true })).toBe('claude');
    expect(pickFunnelProvider({ openai: false, gemini: false, claude: false })).toBeNull();
  });
});

// ---------------------------------------------------------------- gravar, editar, arquivar

const WS = 'ws1';
const generated = (b = brief()) => ({ plan: planDeterministic(b), ia: { usada: false, provider: null, model: null } });

function taskRepo() {
  const created: Array<{ workspaceId: string; titulo: string; funnelId: string; input: unknown; output: unknown }> = [];
  const repo: FunnelTaskRepo = {
    async create(workspaceId, data) {
      created.push({ workspaceId, ...data });
      return { id: `tarefa_${created.length}` };
    }
  };
  return { repo, created };
}

describe('requestFunnel', () => {
  it('grava o funil rascunho e UMA tarefa, liga uma à outra e guarda só o ponteiro e um retrato curto no output', async () => {
    const repo = memoryFunnelRepo();
    const tasks = taskRepo();
    const g = generated();
    const result = await requestFunnel({ repo, tasks: tasks.repo }, WS, g, brief());
    expect(result.funil).toMatchObject({ estado: 'rascunho', taskId: 'tarefa_1', titulo: g.plan.titulo });
    expect(result.funil.pecas).toHaveLength(g.plan.pecas.length);
    expect(result.tarefaId).toBe('tarefa_1');
    expect(tasks.created).toHaveLength(1);
    expect(tasks.created[0]).toMatchObject({ workspaceId: WS, funnelId: result.funil.id });
    const out = readFunnelTask(tasks.created[0].output);
    expect(out.funnelId).toBe(result.funil.id);
    expect(out.etapas).toHaveLength(4);
    expect(out.totalPecas).toBe(g.plan.pecas.length);
    expect((await repo.find(WS, result.funil.id))?.taskId).toBe('tarefa_1');
  });

  it('se a tarefa não puder ser criada, arquiva o funil que acabou de criar e o erro sobe', async () => {
    const repo = memoryFunnelRepo();
    const tasks: FunnelTaskRepo = {
      async create() {
        throw new Error('banco fora');
      }
    };
    await expect(requestFunnel({ repo, tasks }, WS, generated(), brief())).rejects.toThrow('banco fora');
    const [only] = repo.dump();
    expect(only.estado).toBe('arquivado');
  });
});

describe('editFunnel', () => {
  async function seeded() {
    const repo = memoryFunnelRepo();
    const { funil } = await requestFunnel({ repo, tasks: taskRepo().repo }, WS, generated(), brief());
    return { repo, funil };
  }

  it('muda o título e só os campos enviados das peças', async () => {
    const { repo, funil } = await seeded();
    const piece = funil.pecas[0];
    const edited = await editFunnel(repo, WS, funil.id, { titulo: '  Novo   nome ', pecas: [{ id: piece.id, tema: 'Outro tema', dia: 3 }] });
    expect(edited.titulo).toBe('Novo nome');
    expect(edited.pecas[0]).toMatchObject({ tema: 'Outro tema', dia: 3, titulo: piece.titulo, cta: piece.cta });
  });

  it('valida: nada para editar, texto vazio ou grande, dia fora da duração, peça de outro funil, peça repetida', async () => {
    const { repo, funil } = await seeded();
    const id = funil.pecas[0].id;
    const call = (body: Record<string, unknown>) => editFunnel(repo, WS, funil.id, body);
    await expect(call({})).rejects.toMatchObject({ status: 400 });
    await expect(call({ titulo: '   ' })).rejects.toMatchObject({ status: 400 });
    await expect(call({ titulo: 'x'.repeat(201) })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: 'x' })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, tema: 'x'.repeat(501) }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, cta: 'x'.repeat(201) }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, titulo: '' }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, dia: 0 }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, dia: 31 }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, dia: 2.5 }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id, dia: 5 }, { id, dia: 6 }] })).rejects.toMatchObject({ status: 400 });
    await expect(call({ pecas: [{ id: 'de_outro_funil', dia: 5 }] })).rejects.toMatchObject({ status: 404 });
    // nada mudou
    expect((await repo.find(WS, funil.id))?.pecas[0]).toMatchObject({ dia: funil.pecas[0].dia });
  });

  it('peça já enviada à agência não se edita (409) e funil arquivado não se edita (409)', async () => {
    const { repo, funil } = await seeded();
    await repo.markSent(WS, funil.id, [funil.pecas[0].id], 'pedido_1');
    await expect(editFunnel(repo, WS, funil.id, { pecas: [{ id: funil.pecas[0].id, tema: 'x' }] })).rejects.toMatchObject({ status: 409 });
    await repo.updateMeta(WS, funil.id, { estado: 'arquivado' });
    await expect(editFunnel(repo, WS, funil.id, { titulo: 'x' })).rejects.toMatchObject({ status: 409 });
  });

  it('funil aprovado ainda pode ser ajustado', async () => {
    const { repo, funil } = await seeded();
    await repo.updateMeta(WS, funil.id, { estado: 'aprovado' });
    expect((await editFunnel(repo, WS, funil.id, { titulo: 'Ajustado' })).titulo).toBe('Ajustado');
  });

  it('INV-3: funil de outra empresa é 404 em ler, editar e arquivar, e nada muda', async () => {
    const { repo, funil } = await seeded();
    await expect(getFunnel(repo, 'outra', funil.id)).rejects.toMatchObject({ status: 404 });
    await expect(editFunnel(repo, 'outra', funil.id, { titulo: 'invasão' })).rejects.toMatchObject({ status: 404 });
    await expect(archiveFunnel({ repo, tasks: stubTasks([]) }, 'outra', funil.id)).rejects.toMatchObject({ status: 404 });
    await expect(getFunnel(repo, WS, '../etc/passwd')).rejects.toMatchObject({ status: 404 });
    expect((await repo.find(WS, funil.id))?.titulo).toBe(funil.titulo);
    expect((await repo.find(WS, funil.id))?.estado).toBe('rascunho');
  });
});

function stubTasks(rows: Array<{ id: string; estado: string }>): TaskRepo & { decided: Array<{ id: string; estado: string; nota: string | null }> } {
  const decided: Array<{ id: string; estado: string; nota: string | null }> = [];
  return {
    decided,
    async find(_ws, id) {
      return (rows.find((r) => r.id === id) as never) ?? null;
    },
    async decide(_ws, id, data) {
      decided.push({ id, estado: data.estado, nota: data.nota });
      return { id, estado: data.estado } as never;
    }
  };
}

describe('archiveFunnel', () => {
  it('arquiva e recusa a tarefa que ainda esperava na caixa, com uma nota', async () => {
    const repo = memoryFunnelRepo();
    const { funil } = await requestFunnel({ repo, tasks: taskRepo().repo }, WS, generated(), brief());
    const tasks = stubTasks([{ id: funil.taskId!, estado: 'aguardando_aprovacao' }]);
    const archived = await archiveFunnel({ repo, tasks }, WS, funil.id);
    expect(archived.estado).toBe('arquivado');
    expect(tasks.decided).toEqual([{ id: funil.taskId, estado: 'recusada', nota: 'Funil arquivado pelo dono.' }]);
  });

  it('não mexe numa tarefa já decidida e arquivar de novo não faz nada', async () => {
    const repo = memoryFunnelRepo();
    const { funil } = await requestFunnel({ repo, tasks: taskRepo().repo }, WS, generated(), brief());
    const tasks = stubTasks([{ id: funil.taskId!, estado: 'aprovada' }]);
    await archiveFunnel({ repo, tasks }, WS, funil.id);
    await archiveFunnel({ repo, tasks }, WS, funil.id);
    expect(tasks.decided).toEqual([]);
  });

  it('se a tarefa não puder ser fechada, o funil fica arquivado mesmo assim', async () => {
    const repo = memoryFunnelRepo();
    const { funil } = await requestFunnel({ repo, tasks: taskRepo().repo }, WS, generated(), brief());
    const tasks: TaskRepo = {
      async find() {
        throw new Error('banco fora');
      },
      async decide() {
        return null;
      }
    };
    expect((await archiveFunnel({ repo, tasks }, WS, funil.id)).estado).toBe('arquivado');
  });
});

describe('o plano devolvido nunca é compartilhado entre pedidos', () => {
  it('planDeterministic devolve objetos novos (mexer num não muda o próximo)', () => {
    const a: FunnelPlan = planDeterministic(brief());
    a.pecas[0].titulo = 'mudou';
    expect(planDeterministic(brief()).pecas[0].titulo).not.toBe('mudou');
  });
});
