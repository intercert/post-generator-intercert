// Pesquisa de mercado com a busca e a IA simuladas: sem rede, banco ou chave.
import { describe, expect, it } from 'vitest';
import { eventCostMicroUsd, type AiUsageEvent } from '@/lib/ai/usage';
import { DEFAULT_BRAND } from '@/lib/brand';
import { generateResearch, NOTICE_UNORGANIZED } from '@/lib/research/generate';
import { buildSearchUser } from '@/lib/research/prompt';
import { readReport } from '@/lib/research/repo';
import { parseResearchRequest } from '@/lib/research/request';
import { fromClaude, fromGemini, fromOpenai, searchWeb, type SearchAnswer, type SearchRunner } from '@/lib/research/search';
import { safeUrl } from '@/lib/research/sources';
import { validateReport } from '@/lib/research/validate';
import { ideaPostHref } from '@/lib/research/view';

const fontes = [{ n: 1, titulo: 'acme.com.br', url: 'https://acme.com.br/precos' }];
const apurado = 'A Acme vende certificado por R$ 150,00 [1]';
const pedido = { pergunta: 'certificado digital' };
const answer: SearchAnswer = { text: apurado, sources: fontes, model: 'gpt-4o-mini', inputTokens: 10, outputTokens: 10, searches: 2 };

describe('fontes', () => {
  it('só aceita http e https sem credenciais', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,x')).toBeNull();
    expect(safeUrl('https://a:b@x.com')).toBeNull();
    expect(safeUrl('http://x.com/a')).toBe('http://x.com/a');
  });

  it('Claude: citações viram marcas, resultados viram fontes e links do texto saem', () => {
    const out = fromClaude([
      {
        type: 'web_search_tool_result',
        content: [
          { type: 'web_search_result', url: 'https://outro.com', title: 'Outro' },
          { type: 'web_search_result', url: 'ftp://x', title: 'x' }
        ]
      },
      { type: 'text', text: 'A Acme vende. Veja http://inventado.com', citations: [{ type: 'web_search_result_location', url: 'https://acme.com.br', title: 'Acme' }] }
    ] as never);
    expect(out.text).toBe('A Acme vende. Veja  [1]');
    expect(out.sources.map((s) => s.url)).toEqual(['https://acme.com.br/', 'https://outro.com/']);
  });

  it('Gemini: as marcas entram depois do trecho sustentado', () => {
    const out = fromGemini('Acme vende. Fim.', {
      groundingChunks: [{ web: { uri: 'https://v.example/r1', title: 'acme.com.br' } }],
      groundingSupports: [{ segment: { text: 'Acme vende.' }, groundingChunkIndices: [0, 9] }]
    });
    expect(out.text).toBe('Acme vende. [1] Fim.');
    expect(out.sources).toHaveLength(1);
  });

  it('OpenAI: anotações e fontes da chamada de busca', () => {
    const out = fromOpenai([
      { type: 'web_search_call', action: { sources: [{ url: 'https://b.com' }] } },
      { type: 'message', content: [{ type: 'output_text', text: 'Acme. Fim.', annotations: [{ type: 'url_citation', url: 'https://a.com', title: 'A', end_index: 5 }] }] }
    ]);
    expect(out.text).toBe('Acme. [1] Fim.');
    expect(out.sources.map((s) => s.url)).toEqual(['https://a.com/', 'https://b.com/']);
  });
});

describe('searchWeb', () => {
  const deps = (runner: SearchRunner, events: AiUsageEvent[] = []) => ({
    runners: { openai: runner, gemini: runner, claude: runner },
    configured: { openai: true, gemini: true, claude: true },
    record: async (e: AiUsageEvent) => void events.push(e),
    beforeCall: async () => {}
  });
  const args = { provider: 'gemini' as const, system: 's', user: 'u' };
  const never: SearchRunner = async () => {
    throw new Error('não era para chamar');
  };

  it('cai para o próximo provedor e registra cada tentativa', async () => {
    const events: AiUsageEvent[] = [];
    let calls = 0;
    const found = await searchWeb(
      args,
      deps(async () => {
        if (++calls === 1) throw new Error('chave sk-segredo');
        return answer;
      }, events)
    );
    expect(found.provider).toBe('openai');
    expect(events.map((e) => [e.task, e.ok])).toEqual([
      ['pesquisa-mercado', false],
      ['pesquisa-mercado', true]
    ]);
  });

  it('sem fontes em nenhum provedor, falha com mensagem clara', async () => {
    await expect(searchWeb(args, deps(async () => ({ ...answer, sources: [] })))).rejects.toThrow('A busca na web não respondeu');
  });

  it('sem chave, não chama nada; teto recusado não chama a busca', async () => {
    await expect(searchWeb(args, { ...deps(never), configured: { openai: false, gemini: false, claude: false } })).rejects.toThrow('Nenhuma IA com busca');
    const refused = async () => {
      throw new Error('teto');
    };
    await expect(searchWeb(args, { ...deps(never), beforeCall: refused })).rejects.toThrow('teto');
  });

  it('o custo soma as buscas aos tokens', () => {
    const base = { task: 'pesquisa-mercado' as const, provider: 'openai' as const, model: 'gpt-4o-mini', inputTokens: 0, outputTokens: 0, ms: 1, ok: true };
    expect(eventCostMicroUsd({ ...base, searches: 2 })).toBe(20000);
  });
});

describe('relatório', () => {
  const raw = {
    titulo: 'T',
    resumo: 'R https://inventado.com [1]',
    panorama: [{ texto: 'p', fontes: [1, 7] }],
    concorrentes: [
      { nome: 'Acme', site: 'https://acme.com.br/x', preco: 'R$ 150,00', fontes: [1] },
      { nome: 'Fantasma', fontes: [1] }
    ],
    ideias: [{ tipo: 'x', titulo: 'Ideia', objetivo: 'vender' }]
  };

  it('tira links, fontes inexistentes e concorrente que não foi apurado', () => {
    const report = validateReport(raw, pedido, apurado, fontes)!;
    expect(report.resumo).toBe('R');
    expect(report.panorama[0].fontes).toEqual([1]);
    expect(report.concorrentes).toEqual([expect.objectContaining({ nome: 'Acme', site: 'https://acme.com.br', preco: 'R$ 150,00' })]);
    expect(report.ideias[0].tipo).toBe('conteudo');
  });

  it('preço não publicado e site desconhecido são descartados', () => {
    const report = validateReport({ ...raw, concorrentes: [{ nome: 'Acme', site: 'golpe.com', preco: 'R$ 99', fontes: [1] }] }, pedido, apurado, fontes)!;
    expect(report.concorrentes[0].preco).toBeUndefined();
    expect(report.concorrentes[0].site).toBeUndefined();
  });

  it('lê o gravado sem confiar no endereço', () => {
    const saved = readReport({ fontes: [{ n: 1, url: 'javascript:x' }], concorrentes: [{ nome: 'a', site: 'javascript:x' }] });
    expect(saved.fontes).toEqual([]);
    expect(saved.concorrentes[0].site).toBeUndefined();
  });

  it('se a organização falhar, entrega o texto pesquisado com as fontes', async () => {
    const report = await generateResearch({
      request: pedido,
      brand: DEFAULT_BRAND,
      provider: 'gemini',
      search: async () => ({ ...answer, provider: 'gemini' }),
      complete: async () => ({ text: 'não é json', provider: 'gemini', model: 'm' })
    });
    expect(report).toMatchObject({ resumo: apurado, fontes });
    expect(report.avisos).toContain(NOTICE_UNORGANIZED);
  });

  it('valida o pedido e monta o link de Criar post', () => {
    expect(() => parseResearchRequest({ pergunta: '  ' })).toThrow('Diga o que você quer pesquisar.');
    expect(ideaPostHref({ titulo: 'Renovar', descricao: '', objetivo: 'vender' })).toMatch(/^\/\?tema=Renovar.*objetivo=vender/);
  });
});

describe('palavras-chave', () => {
  it('vão no pedido e entram no relatório, sem fonte inventada', () => {
    const request = parseResearchRequest({ pergunta: 'certificado', palavrasChave: ' renovar  e-CNPJ ' });
    expect(request.palavrasChave).toBe('renovar e-CNPJ');
    expect(buildSearchUser(request)).toContain('renovar e-CNPJ');
    const report = validateReport({ resumo: 'r', palavrasChave: [{ termo: 'renovar e-CNPJ', fontes: [9] }, { termo: '' }] }, request, '', []);
    expect(report?.palavrasChave).toEqual([{ termo: 'renovar e-CNPJ', intencao: '', uso: '', fontes: [] }]);
  });
});
