// Funções puras dos pipelines: criação, PATCH, métricas e análise. Sem banco, rede nem chave.
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { DEFAULT_BRAND } from '@/lib/brand';
import { analyzePipeline, type AnalysisDeps } from '@/lib/pipeline/analysis';
import { pipelineFromStrategy } from '@/lib/pipeline/create';
import { PIPELINE_LIMITS, readData, type PipelineRecord } from '@/lib/pipeline/data';
import { latestMetrics } from '@/lib/pipeline/metrics';
import { applyPatch, parsePatch } from '@/lib/pipeline/patch';
import { planDeterministic } from '@/lib/strategy/fallback';
import type { StrategyBrief, StrategyView } from '@/lib/strategy/types';

const strategy = (brief: StrategyBrief): StrategyView => ({ ...planDeterministic(brief), id: 'est', briefing: brief, origem: 'modelo', createdAt: new Date(0).toISOString() });
const record = (brief: StrategyBrief = { intencao: 'Renovar o certificado' }): PipelineRecord => ({
  ...pipelineFromStrategy(strategy(brief)),
  id: 'p',
  imagem: null,
  publicacaoId: null,
  createdAt: new Date(0),
  updatedAt: new Date(0)
});

describe('criar a partir da estratégia', () => {
  it('não inventa o que não foi informado', () => {
    const { data } = record();
    expect(data.postagem).toMatchObject({ legenda: '', verba: '', quando: '', cta: 'Fale com a gente' });
    expect(data.prompt).not.toMatch(/R\$|informado:/);
    expect(data.atendimento.mensagens.length).toBeGreaterThan(0);
    expect(data.atendimento.objecoes.length).toBeGreaterThan(0);
    expect(data.resultado).toEqual({ gasto: null, contatos: null, vendas: null });
    expect(readData(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('usa o anúncio, a captura e o pedido', () => {
    const { data } = record({ intencao: 'Vender mais', produto: 'Curso', preco: 'R$ 90', link: 'loja.com.br', prazo: '10/01' });
    expect(data.postagem.legenda).toContain('loja.com.br');
    expect(data.postagem.cta).toBe('Acesse loja.com.br');
    expect(data.postagem.quando).toContain('10/01');
    expect(data.captura.campos).toContain('WhatsApp');
    expect(data.prompt).toContain('R$ 90');
  });
});

describe('PATCH', () => {
  it('recusa o que está fora do formato ou do limite', () => {
    for (const bad of [
      {},
      { imagem: { imagem: 'data:image/svg+xml;base64,AAAA' } },
      { imagem: { imagem: 'https://x.com/a.png' } },
      { imagem: { imagem: `data:image/png;base64,${'A'.repeat(PIPELINE_LIMITS.imagem)}` } },
      { resultado: { contatos: 1.5 } },
      { resultado: { gasto: -1 } },
      { postagem: { legenda: 'a'.repeat(2201) } },
      { aprovar: { passo: 'x', aprovado: true } }
    ]) {
      expect(() => parsePatch(bad), JSON.stringify(bad).slice(0, 80)).toThrow(ApiError);
    }
    expect(parsePatch({ imagem: { imagem: 'data:image/png;base64,AAAA' } }).imagem?.imagem).toBe('data:image/png;base64,AAAA');
  });

  it('mudar o conteúdo tira a aprovação do passo; aprovar no mesmo pedido vale', () => {
    const approved = applyPatch(record(), { aprovar: { passo: 'postagem', aprovado: true } });
    expect(approved.data.aprovados).toEqual(['postagem']);
    expect(applyPatch(approved, { postagem: { cta: 'Outro' } }).data.aprovados).toEqual([]);
    expect(applyPatch(approved, { postagem: { cta: 'Outro' }, aprovar: { passo: 'postagem', aprovado: true } }).data.aprovados).toEqual(['postagem']);
  });

  it('aplica ou descarta a sugestão só a pedido', () => {
    const base = record();
    base.data.analise = { situacao: 'precisa-ajuste', percebido: 'x', sugestao: { passo: 'postagem', campo: 'cta', valor: 'Novo', porque: 'y' }, geradaEm: '' };
    const applied = applyPatch(base, { aplicarSugestao: true });
    expect(applied.data.postagem.cta).toBe('Novo');
    expect(applied.data.analise?.sugestao).toBeNull();
    expect(applyPatch(base, { aplicarSugestao: false }).data.postagem.cta).toBe('Fale com a gente');
    expect(() => applyPatch(applied, { aplicarSugestao: true })).toThrow(ApiError);
  });
});

describe('métricas', () => {
  it('pega a última coleta boa e mantém o nulo', () => {
    const row = (day: number, ok: boolean, reach: number | null) => ({ publicationId: 'a', collectedAt: new Date(Date.UTC(2026, 0, day)), ok, reach, saved: null, likes: 0, comments: null });
    expect(latestMetrics([row(1, true, 5), row(2, true, null), row(3, false, 9)]).get('a')).toMatchObject({ alcance: null, curtidas: 0, salvamentos: null });
    expect(latestMetrics([row(1, false, 1)]).size).toBe(0);
  });
});

describe('análise', () => {
  const answer = (json: unknown) => vi.fn(async () => ({ text: JSON.stringify(json), provider: 'gemini' as const, model: 'm' }));
  const deps = (over: Partial<AnalysisDeps> = {}): AnalysisDeps => {
    const data = record().data;
    data.resultado = { gasto: 50, contatos: 0, vendas: null };
    return { titulo: 'T', brief: { intencao: 'Renovar' }, data, metricas: null, brand: DEFAULT_BRAND, provider: 'gemini', ...over };
  };

  it('sem números: poucos dados, sem chamar a IA', async () => {
    const complete = answer({});
    const out = await analyzePipeline(deps({ data: record().data, complete }));
    expect(out).toMatchObject({ situacao: 'poucos-dados', sugestao: null });
    expect(complete).not.toHaveBeenCalled();
  });

  it('usa a resposta válida da IA', async () => {
    const complete = answer({ situacao: 'precisa-ajuste', percebido: 'Gastou R$ 50 sem contatos.', sugestao: { campo: 'cta', valor: 'Chame no direct', porque: 'Mais direto.' } });
    const out = await analyzePipeline(deps({ complete }));
    expect(out.sugestao).toMatchObject({ passo: 'postagem', campo: 'cta', valor: 'Chame no direct' });
  });

  it('dado inventado ou IA com erro: valem as regras', async () => {
    const invented = answer({ situacao: 'indo-bem', percebido: 'Ok.', sugestao: { campo: 'cta', valor: 'Só R$ 10 hoje', porque: 'x' } });
    const broken = vi.fn(async () => {
      throw new Error('falhou');
    });
    for (const complete of [invented, broken]) {
      const out = await analyzePipeline(deps({ complete }));
      expect(out.situacao).toBe('precisa-ajuste');
      expect(out.sugestao?.valor).not.toContain('R$');
    }
  });

  it('o teto de gasto sobe como erro', async () => {
    const complete = vi.fn(async () => {
      throw new ApiError('Teto atingido.', 429);
    });
    await expect(analyzePipeline(deps({ complete }))).rejects.toThrow('Teto');
  });
});
