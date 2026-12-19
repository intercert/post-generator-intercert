import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { DEFAULT_BRAND } from '@/lib/brand';
import { parseStrategyBrief } from './brief';
import { caseOf, planDeterministic } from './fallback';
import { generateStrategy, NOTICE_AI_ERROR, NOTICE_AI_INVALID, NOTICE_NO_AI } from './generate';
import { memoryStrategyRepo, readPlan } from './repo';
import { STRATEGY_LIMITS, type StrategyBrief, type StrategyPlan } from './types';
import { validateAiPlan } from './validate';

const brand = { ...DEFAULT_BRAND, nome: 'InterCert' };
const RENEW: StrategyBrief = { intencao: 'Chamar o pessoal para renovar o certificado no site, com desconto' };
const FULL: StrategyBrief = { intencao: 'Vender CD no meu site', produto: 'CD', preco: '99,90', desconto: '10% à vista', prazo: 'até 31/12', link: 'https://loja.exemplo.com.br/cd', verba: 'R$ 300', canais: 'WhatsApp' };
const aiPlan = (brief = RENEW): StrategyPlan => ({ ...planDeterministic(brief), titulo: 'Plano da IA' });
const withText = (texto: string, brief: StrategyBrief) => {
  const plan = aiPlan(brief);
  plan.camadas[1].mensagens = [{ titulo: 'M', texto }];
  return validateAiPlan(plan, brief, brand);
};

describe('parseStrategyBrief', () => {
  it('só a intenção é obrigatória; campos vazios ficam de fora', () => {
    expect(parseStrategyBrief({ intencao: '  vender\n mais ', preco: ' ', link: 'x.com.br' })).toEqual({ intencao: 'vender mais', link: 'x.com.br' });
  });

  it('recusa sem intenção ou com texto grande demais (400)', () => {
    for (const body of [null, {}, { intencao: 'a'.repeat(601) }, { intencao: 'a', preco: 'b'.repeat(201) }]) {
      expect(() => parseStrategyBrief(body)).toThrow(ApiError);
    }
  });
});

describe('modelo de reserva', () => {
  const cases: StrategyBrief[] = [RENEW, FULL, { intencao: 'Reativar clientes inativos' }, { intencao: 'Quero mais agendamentos' }, { intencao: 'Ficar conhecido na cidade' }];

  it('passa na própria conferência em todos os casos, dentro dos limites', () => {
    for (const brief of cases) {
      const plan = planDeterministic(brief);
      expect(validateAiPlan(plan, brief, brand), brief.intencao).not.toBeNull();
      expect(plan.camadas.length).toBeGreaterThanOrEqual(STRATEGY_LIMITS.camadasMin);
      expect(plan.camadas.length).toBeLessThanOrEqual(STRATEGY_LIMITS.camadasMax);
    }
  });

  it('renovação começa pela base; venda começa pelo anúncio', () => {
    expect(caseOf(RENEW)).toBe('renovacao');
    expect(planDeterministic(RENEW).camadas[0].tipo).toBe('base');
    expect(planDeterministic(FULL).camadas[0].tipo).toBe('anuncio');
  });

  it('usa o que foi informado e deixa marcador no que falta', () => {
    const full = JSON.stringify(planDeterministic(FULL));
    for (const value of [FULL.preco!, FULL.desconto!, FULL.prazo!, FULL.link!]) expect(full).toContain(value);
    const bare = JSON.stringify(planDeterministic(RENEW));
    expect(bare).toContain('[link]');
    expect(bare).not.toMatch(/%|https?:/);
  });
});

describe('validateAiPlan', () => {
  it('aceita um plano bom e marca a verba como estimativa', () => {
    const plan = aiPlan(FULL);
    plan.camadas[0].anuncio!.verba = 'R$ 20 por dia';
    expect(validateAiPlan(plan, FULL, brand)?.camadas[0].anuncio?.verba).toBe('Estimativa: R$ 20 por dia');
  });

  it.each([
    'Só R$ 49 para você',
    'Ganhe 30% agora',
    'Acesse www.inventado.com',
    'Acesse https://loja.exemplo.com.br/outra',
    'Válido até sexta',
    'Vence em 15/01',
    'Por tempo limitado',
    'Últimas vagas',
    'Resultado garantido'
  ])('recusa dado inventado: %s', (texto) => {
    expect(withText(texto, { ...FULL, prazo: undefined })).toBeNull();
  });

  it('aceita o que o dono informou, inclusive o link e o valor', () => {
    expect(withText('CD por R$ 99,90 com 10% à vista, até 31/12: https://loja.exemplo.com.br/cd', FULL)).not.toBeNull();
  });

  it('só anuncia desconto se houver um', () => {
    expect(withText('Renove com desconto', RENEW)).not.toBeNull();
    expect(withText('Renove com desconto', { intencao: 'Renovar certificado' })).toBeNull();
  });

  it('recusa forma errada', () => {
    const bad: Array<(p: StrategyPlan) => unknown> = [
      (p) => ({ ...p, camadas: p.camadas.slice(0, 2) }),
      (p) => ({ ...p, camadas: [...p.camadas, ...p.camadas] }),
      (p) => ({ ...p, titulo: '' }),
      (p) => ({ ...p, camadas: p.camadas.map((c) => ({ ...c, tipo: 'xyz' })) }),
      (p) => ({ ...p, camadas: p.camadas.map((c) => ({ ...c, entregas: [] })) }),
      (p) => ({ ...p, camadas: p.camadas.map((c) => ({ ...c, tipo: 'anuncio', anuncio: undefined })) }),
      (p) => ({ ...p, camadas: p.camadas.map((c) => ({ ...c, nome: 'igual' })) }),
      (p) => ({ ...p, avisos: Array(7).fill('a') }),
      () => []
    ];
    for (const change of bad) expect(validateAiPlan(change(aiPlan()), RENEW, brand)).toBeNull();
  });
});

describe('generateStrategy', () => {
  const run = (text: string | Error) => {
    const complete = vi.fn(async () => {
      if (text instanceof Error) throw text;
      return { text, provider: 'gemini' as const, model: 'm' };
    });
    return { complete, result: generateStrategy({ brief: RENEW, brand, memoria: 'MEMÓRIA: sem gírias', complete, provider: 'gemini', workspaceId: 'w1' }) };
  };

  it('usa a IA pela tarefa estrategia-comercial, com marca e memória, e avisa o que falta', async () => {
    const { complete, result } = run(JSON.stringify(aiPlan()));
    const out = await result;
    expect(out.origem).toBe('ia');
    expect(out.plan.titulo).toBe('Plano da IA');
    expect(out.plan.avisos.join(' ')).toContain('preço');
    const args = (complete.mock.calls[0] as unknown as [{ task: string; user: string; json: boolean; workspaceId: string }])[0];
    expect(args).toMatchObject({ task: 'estrategia-comercial', json: true, workspaceId: 'w1' });
    expect(args.user).toContain('EMPRESA: InterCert');
    expect(args.user).toContain('MEMÓRIA: sem gírias');
  });

  it('cai no modelo quando a IA falha, vem inválida ou não existe, sem repassar a mensagem do provedor', async () => {
    const failed = await run(new Error('chave sk-123')).result;
    expect(failed.origem).toBe('modelo');
    expect(failed.plan.avisos[0]).toBe(NOTICE_AI_ERROR);
    expect(JSON.stringify(failed)).not.toContain('sk-123');
    expect((await run('não é json').result).plan.avisos[0]).toBe(NOTICE_AI_INVALID);
    expect((await generateStrategy({ brief: RENEW, brand, provider: null })).plan.avisos[0]).toBe(NOTICE_NO_AI);
  });

  it('repassa a recusa do teto de gasto', async () => {
    await expect(run(new ApiError('teto', 429)).result).rejects.toMatchObject({ status: 429 });
  });
});

describe('repositório', () => {
  it('isola por empresa', async () => {
    const repo = memoryStrategyRepo();
    const view = await repo.create('a', { briefing: RENEW, plan: planDeterministic(RENEW), origem: 'modelo' });
    expect(await repo.find('b', view.id)).toBeNull();
    expect(await repo.list('b')).toEqual([]);
    expect(await repo.remove('b', view.id)).toBe(false);
    expect((await repo.list('a'))[0]).toMatchObject({ id: view.id, camadas: view.camadas.length });
    expect(await repo.remove('a', view.id)).toBe(true);
  });

  it('lê o que está gravado sem confiar nele', () => {
    expect(readPlan(null).camadas).toEqual([]);
    const plan = planDeterministic(FULL);
    expect(readPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });
});
