import { describe, expect, it } from 'vitest';
import { agentPrompt, applyEdit } from './logic';
import { AD_FIELDS, DIVISION_ID, type AdPlanView } from './types';
import { UNKNOWN_VALUE, validateAdPlan } from './validate';

const sources = [{ n: 1, titulo: 'fonte', url: 'https://exemplo.com.br/' }];
const raw = {
  momento: [{ texto: 'Virada de ano [1]', fontes: [1, 9] }],
  canais: [
    { rede: 'meta', principal: false, motivo: 'apoio' },
    { rede: 'google', principal: true, motivo: 'busca' }
  ],
  divisao: { valor: 'R$ 600 no Google e R$ 300 no Meta', motivo: 'intenção de compra' },
  itens: (['google', 'meta'] as const).flatMap((rede) => AD_FIELDS[rede].map((f) => ({ rede, chave: f.chave, valor: `valor de ${f.chave}`, motivo: 'porque sim' }))),
  avisos: []
};
const view = (): AdPlanView => ({ ...validateAdPlan(raw, sources, 'R$ 900')!, origem: 'estrategia', origemId: 'e1', analisadoEm: '2026-12-29T12:00:00.000Z' });
const brief = { objetivo: 'Renovar certificado', detalhes: [], resumo: '' };

describe('plano de anúncios', () => {
  it('põe o canal principal primeiro e tira fonte que não existe', () => {
    const plan = view();
    expect(plan.canais[0].rede).toBe('google');
    expect(plan.momento[0]).toEqual({ texto: 'Virada de ano', fontes: [1] });
    expect(plan.itens).toHaveLength(15);
  });

  it('troca por "A definir" o que cita preço não informado', () => {
    const itens = raw.itens.map((i) => (i.rede === 'google' && i.chave === 'anuncio' ? { ...i, valor: 'Certificado por R$ 99' } : i));
    const plan = validateAdPlan({ ...raw, itens }, sources, 'R$ 900')!;
    expect(plan.itens.find((i) => i.id === 'google.anuncio')?.valor).toBe(UNKNOWN_VALUE);
    expect(plan.itens.find((i) => i.id === DIVISION_ID)?.valor).toContain('R$ 600');
  });

  it('traz os anúncios prontos como itens e descarta o que inventa preço', () => {
    const ad = { persona: 'MEI', dor: 'vence logo', diferencial: 'online', titulo: 'Renove', texto: 'Renove pelo site', chamada: 'Comprar', arte: 'tela do site' };
    const plan = validateAdPlan({ ...raw, kit: [ad, { ...ad, texto: 'Só R$ 9' }] }, sources, 'R$ 900')!;
    const kit = plan.itens.filter((i) => i.id.startsWith('kit.'));
    expect(kit).toHaveLength(1);
    expect(kit[0]!.valor).toContain('Título: Renove');
    expect(agentPrompt(applyEdit({ ...view(), itens: plan.itens }, { todos: true }), 'meta', brief, 'InterCert')).toContain('Anúncio 1');
  });

  it('recusa plano sem canal', () => {
    expect(validateAdPlan({ ...raw, canais: [] }, sources, '')).toBeNull();
  });

  it('só gera o prompt com tudo aprovado, e a edição pede nova aprovação', () => {
    const plan = view();
    expect(agentPrompt(plan, 'google', brief, 'InterCert')).toBeNull();
    const approved = applyEdit(plan, { todos: true });
    const prompt = agentPrompt(approved, 'google', brief, 'InterCert');
    expect(prompt).toContain('PAUSADO');
    expect(prompt).not.toContain('Objetivo da campanha');
    const edited = applyEdit(approved, { item: { id: 'google.regiao', valor: 'Goiânia', aprovado: true } });
    expect(agentPrompt(edited, 'google', brief, 'InterCert')).toBeNull();
  });
});
