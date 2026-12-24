import { describe, expect, it } from 'vitest';
import { validateBrief, DEFAULT_BRIEF_FORM } from '@/lib/agents/funnel-view';
import { normalizeEntry } from '@/lib/calendar';
import { DEFAULT_BRAND } from '@/lib/brand';
import { sourcesOf } from '@/lib/strategy/guard';
import { STRATEGY_LIMITS, type StrategyView } from '@/lib/strategy/types';
import {
  closestFormat,
  funnelHref,
  intentOf,
  layerDay,
  marketContext,
  readPrefill,
  scriptHref,
  slotFor,
  strategyFromResearchHref,
  strategyRequest,
  trafficHref
} from './planning';

const layer = {
  nome: 'Base que vai vencer',
  acao: 'Chamar para renovar.',
  publico: 'Clientes atuais',
  anuncio: { conteudo: 'Renove seu certificado', legenda: '', publico: '', verba: 'R$ 900' }
};

const strategy = (briefing: StrategyView['briefing']) => ({ briefing, camadas: [layer] }) as unknown as StrategyView;
/** Só o que chega preenchido; o passo e a parte do caminho são conferidos à parte. */
const paramsOf = (href: string) => Object.fromEntries([...new URL(href, 'http://x').searchParams].filter(([key]) => key !== 'passo' && key !== 'parte'));

describe('pesquisa -> estratégia', () => {
  const resumo = 'As empresas buscam rapidez. O concorrente cobra R$ 199. Há 20% de desconto no site www.outro.com.br. O atendimento presencial pesa.';

  it('leva o contexto sem os preços, descontos e links dos outros', () => {
    expect(marketContext(resumo)).toBe('As empresas buscam rapidez. O atendimento presencial pesa.');
    const intencao = strategyRequest('Vender certificado', resumo);
    expect(intencao).toContain('atendimento presencial');
    const sources = sourcesOf({ intencao }, DEFAULT_BRAND);
    expect([sources.money.size, sources.percent.size, sources.urls.size, sources.hasDiscount]).toEqual([0, 0, 0, false]);
  });

  it('cabe no limite e o pedido do dono continua separável', () => {
    const intencao = strategyRequest('Vender certificado', 'Muito texto. '.repeat(200));
    expect(intencao.length).toBeLessThanOrEqual(STRATEGY_LIMITS.intencao);
    expect(intentOf(intencao)).toBe('Vender certificado');
    expect(strategyRequest('a'.repeat(580), resumo)).toBe('a'.repeat(580));
    expect(strategyRequest('Vender', '')).toBe('Vender');
  });
});

describe('estratégia -> produção', () => {
  it('sem dado informado, não vai preço, verba nem oferta', () => {
    const e = strategy({ intencao: 'Renovar certificados' });
    expect(paramsOf(trafficHref(e, layer))).toEqual({ anunciar: 'Renove seu certificado' });
    expect(paramsOf(funnelHref(e))).toEqual({ objetivo: 'Renovar certificados', publico: 'Clientes atuais' });
    expect(paramsOf(scriptHref(e, layer))).toEqual({ pedido: 'Vídeo sobre: Renove seu certificado' });
    expect(layerDay(e, layer).detalhes).not.toContain('R$');
  });

  it('vai para a parte certa do Plano e mantém a estratégia em foco', () => {
    const e = { ...strategy({ intencao: 'Renovar' }), id: 'e1' };
    expect(trafficHref(e, layer).startsWith('/campanha?passo=plano&parte=anuncio&estrategia=e1&')).toBe(true);
    expect(funnelHref(e).startsWith('/campanha?passo=plano&parte=funil&estrategia=e1&')).toBe(true);
    expect(strategyFromResearchHref('Vender', '').startsWith('/campanha?passo=plano&parte=estrategia&')).toBe(true);
  });

  it('leva o que o dono informou', () => {
    const e = strategy({ intencao: 'Renovar', produto: 'e-CPF A1', preco: 'R$ 1.150,50', verba: 'R$ 300', desconto: '10%' });
    expect(paramsOf(trafficHref(e, layer))).toEqual({ anunciar: 'e-CPF A1', verba: '300', preco: '1.150,5' });
    expect(paramsOf(funnelHref(e)).oferta).toBe('e-CPF A1. Preço: R$ 1.150,50. Desconto: 10%');
    expect(layerDay(e, layer).detalhes).toContain('Desconto: 10%');
  });

  it('o briefing do funil preenchido passa na validação da tela', () => {
    const values = readPrefill(new URL(funnelHref(strategy({ intencao: 'Vender mais', produto: 'Certificado' })), 'http://x').searchParams, {
      objetivo: 300,
      oferta: 300
    });
    expect(validateBrief({ ...DEFAULT_BRIEF_FORM, ...values }).ok).toBe(true);
  });

  it('o dia sai válido para o calendário', () => {
    const draft = layerDay(strategy({ intencao: 'x'.repeat(600) }), layer);
    expect(normalizeEntry({ date: '2027-01-05', slot: 1, status: 'pendente', ...draft })).toMatchObject(draft);
  });
});

describe('o que chega e onde cabe', () => {
  it('readPrefill apara, corta e ignora o que não veio', () => {
    expect(readPrefill(new URLSearchParams('pedido=%20abcdef%20&x=1'), { pedido: 3 })).toEqual({ pedido: 'abc' });
    expect(readPrefill(new URLSearchParams('id=1'), { pedido: 3 })).toBeNull();
  });

  it('usa a posição livre e recusa dia cheio', () => {
    const date = '2027-01-05';
    expect(slotFor([], date)).toEqual({ slot: 1 });
    expect(slotFor([{ date, slot: 1 }], date)).toEqual({ slot: 2 });
    expect(slotFor([{ date, slot: 1 }, { date, slot: 2 }], date)).toHaveProperty('error');
  });

  it('acha o formato pela proporção', () => {
    const formats = [{ id: 'q', width: 1080, height: 1080 }, { id: 's', width: 1080, height: 1920 }];
    expect(closestFormat(formats, 512, 900).id).toBe('s');
    expect(closestFormat(formats, 800, 820).id).toBe('q');
  });
});
