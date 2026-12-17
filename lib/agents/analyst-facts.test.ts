import { describe, expect, it } from 'vitest';
import { bundleOf, overviewOf, POSTS, post, ROWS_WITH_PERMISSION, ROWS_WITHOUT_PERMISSION, TODAY } from '@/lib/agents/analyst-test-data';
import { buildFacts, deterministicSummary, hasEnoughData, longestGap, maskPersonalData, periodWindow } from '@/lib/agents/analyst-facts';

const get = (bundle: ReturnType<typeof bundleOf>, id: string) => bundle.fatos.find((f) => f.id === id)!;

describe('periodWindow', () => {
  it('o período termina ontem e o anterior vem logo antes, do mesmo tamanho', () => {
    expect(periodWindow('7d', TODAY)).toEqual({ id: '7d', dias: 7, desde: '2026-12-10', ate: '2026-12-16', anteriorDesde: '2026-12-03', anteriorAte: '2026-12-09' });
    const p30 = periodWindow('30d', TODAY);
    expect(p30).toMatchObject({ desde: '2026-11-17', ate: '2026-12-16', anteriorDesde: '2026-10-18', anteriorAte: '2026-11-16' });
    expect(periodWindow('90d', TODAY).dias).toBe(90);
  });
});

describe('fatos com o token de hoje (sem a permissão de insights)', () => {
  const bundle = bundleOf(ROWS_WITHOUT_PERMISSION);

  it('alcance e visualizações são "sem dado", nunca zero, e a frase explica a permissão sem culpar o dono', () => {
    for (const id of ['alcance', 'visualizacoes', 'visitas-ao-perfil', 'interacoes-da-conta']) {
      const f = get(bundle, id);
      expect(f.semDado).toBe(true);
      expect(f.valor).toBeNull();
      expect(f.anterior).toBeNull();
      expect(f.variacaoPercent).toBeNull();
    }
    const reach = get(bundle, 'alcance').frase;
    expect(reach).toContain('sem dado');
    expect(reach).toContain('permissão de insights');
    expect(reach).not.toMatch(/você (esqueceu|errou)|culpa/i);
    expect(bundle.faltaPermissao).toBe(true);
    expect(get(bundle, 'seguidores-novos')).toMatchObject({ semDado: true, valor: null });
  });

  it('o total de seguidores e os números dos posts continuam existindo', () => {
    expect(get(bundle, 'seguidores-total')).toMatchObject({ semDado: false, valor: 1200 });
    expect(get(bundle, 'seguidores-total').frase).toBe('A conta tem 1.200 seguidores.');
  });

  it('publicações por tipo e variação contra o período anterior', () => {
    expect(get(bundle, 'publicacoes')).toMatchObject({ valor: 3, anterior: 1, variacaoPercent: 200, semDado: false });
    expect(get(bundle, 'publicacoes').frase).toBe('Publicações: 3 posts nos últimos 7 dias (antes: 1, +200% contra o período anterior).');
    expect(get(bundle, 'publicacoes-reels')).toMatchObject({ valor: 1, anterior: 0 });
    expect(get(bundle, 'publicacoes-feed')).toMatchObject({ valor: 2, anterior: 1 });
    expect(get(bundle, 'publicacoes-carrosseis')).toMatchObject({ valor: 0, anterior: 0, semDado: false });
  });

  it('curtidas, comentários e interações por post, com o período anterior', () => {
    expect(get(bundle, 'curtidas')).toMatchObject({ valor: 70, anterior: 15 });
    expect(get(bundle, 'comentarios')).toMatchObject({ valor: 7, anterior: 5 });
    expect(get(bundle, 'interacoes')).toMatchObject({ valor: 77, anterior: 20, variacaoPercent: 285 });
    expect(get(bundle, 'interacoes-por-post')).toMatchObject({ valor: 26, anterior: 20 });
  });

  it('melhor formato: o reel rende mais por post; só compara quando há dois formatos', () => {
    expect(get(bundle, 'melhor-formato')).toMatchObject({ semDado: false, valor: 45, detalhe: 'Reel' });
    expect(get(bundle, 'melhor-formato').frase).toBe('O formato que mais rendeu no período foi Reel: em média 45 curtidas e comentários por post.');
    const onlyFeed = bundleOf(ROWS_WITHOUT_PERMISSION, '7d', [post('a', '2026-12-12T15:00:00Z', 5, 1), post('b', '2026-12-13T15:00:00Z', 7, 1)]);
    const f = get(onlyFeed, 'melhor-formato');
    expect(f.semDado).toBe(true);
    expect(f.frase).toContain('Só um formato');
  });

  it('melhor dia e horário e horário online: sem dado quando falta base, com o motivo', () => {
    expect(get(bundle, 'melhor-dia-horario').semDado).toBe(true); // só 4 posts em 90 dias
    expect(get(bundle, 'melhor-horario-online')).toMatchObject({ semDado: true });
    expect(get(bundle, 'melhor-horario-online').frase).toContain('permissão');
  });

  it('melhor dia e horário aparece com 5 posts ou mais nos últimos 90 dias', () => {
    const many = [...POSTS, post('x', '2026-12-11T20:00:00Z', 90, 10)];
    const f = get(bundleOf(ROWS_WITHOUT_PERMISSION, '7d', many), 'melhor-dia-horario');
    expect(f.semDado).toBe(false);
    expect(f.detalhe).toBe('sexta, a partir das 15h');
    expect(f.frase).toContain('na sexta');
    expect(f.frase).toContain('90 dias');
  });

  it('posts em destaque: até três, por interações, com os dados pessoais mascarados', () => {
    const destaques = bundle.fatos.filter((f) => f.id.startsWith('destaque-'));
    expect(destaques.map((d) => d.valor)).toEqual([45, 22, 10]);
    expect(destaques[0].detalhe).toContain('Reel');
    const mail = destaques.find((d) => d.detalhe?.includes('Fale com a gente'))!;
    expect(mail.frase).not.toContain('contato@empresa.com.br');
    expect(JSON.stringify(bundle)).not.toContain('contato@empresa');
    expect(JSON.stringify(bundle)).not.toContain('empresa.exemplo'); // o @ da conta não vai para os fatos
  });

  it('dias sem postar e o maior intervalo seguido', () => {
    const f = get(bundle, 'dias-sem-postar');
    expect(f).toMatchObject({ valor: 5, detalhe: 'maior intervalo seguido: 2 dias' });
    expect(f.frase).toContain('Ficou 5 dos 7 dias sem publicar');
    expect(longestGap([1, 0, 0, 2, 0, 0, 0])).toBe(3);
    expect(longestGap([1, 2])).toBe(0);
  });

  it('o resultado nunca guarda segredo nem o nome da conta', () => {
    const text = JSON.stringify(bundle);
    expect(text).not.toMatch(/api[_-]?key|senha|password|EAA[A-Za-z0-9]{10,}/i);
  });
});

describe('fatos com a permissão', () => {
  const bundle = bundleOf(ROWS_WITH_PERMISSION);
  it('alcance, visualizações e seguidores novos viram números, com variação', () => {
    expect(get(bundle, 'alcance')).toMatchObject({ valor: 1400, anterior: 700, variacaoPercent: 100, semDado: false });
    expect(get(bundle, 'visualizacoes')).toMatchObject({ valor: 2800, anterior: 2100 });
    expect(get(bundle, 'seguidores-novos').valor).toBe(21);
    expect(bundle.faltaPermissao).toBe(false);
    expect(get(bundle, 'alcance').frase).toBe('Alcance da conta: 1.400 nos últimos 7 dias (antes: 700, +100% contra o período anterior).');
  });
});

describe('sem posts guardados', () => {
  it('tudo o que vem dos posts é "sem dado", nunca zero', () => {
    const bundle = bundleOf(ROWS_WITHOUT_PERMISSION, '30d', []);
    for (const id of ['publicacoes', 'publicacoes-reels', 'curtidas', 'comentarios', 'interacoes', 'interacoes-por-post', 'melhor-formato', 'dias-sem-postar', 'destaque-1']) {
      const f = get(bundle, id);
      expect(f.semDado, id).toBe(true);
      expect(f.valor, id).toBeNull();
    }
    expect(get(bundle, 'publicacoes').frase).toContain('ainda não guardou os posts');
  });

  it('posts existem mas nenhum no período: publicar zero é um zero verdadeiro', () => {
    const bundle = bundleOf(ROWS_WITHOUT_PERMISSION, '7d', [post('velho', '2026-09-01T15:00:00Z', 5, 1)]);
    expect(get(bundle, 'publicacoes')).toMatchObject({ valor: 0, semDado: false });
    expect(get(bundle, 'dias-sem-postar')).toMatchObject({ valor: 7 });
    expect(get(bundle, 'destaque-1').semDado).toBe(true);
  });
});

describe('explicação sem IA', () => {
  it('o resumo usa só as frases dos fatos e avisa o que está sem dado', () => {
    const summary = deterministicSummary(bundleOf(ROWS_WITHOUT_PERMISSION));
    expect(summary).toContain('De 10/12 a 16/12:');
    expect(summary).toContain('Publicações: 3 posts');
    expect(summary).toContain('Alcance e visualizações estão sem dado');
    expect(summary).toContain('permissão de insights');
  });

  it('sem nenhum número, diz que não há o que analisar; hasEnoughData confere', () => {
    const empty = buildFacts({ overview: overviewOf([]), posts: [], today: TODAY });
    expect(hasEnoughData(empty.fatos)).toBe(false);
    expect(deterministicSummary(empty)).toContain('Ainda não há números suficientes');
    expect(hasEnoughData(bundleOf().fatos)).toBe(true);
  });
});

describe('maskPersonalData', () => {
  it('tira e-mail, link, @ e telefone', () => {
    expect(maskPersonalData('Fale com maria@x.com.br ou @maria.silva, tel (11) 91234-5678, https://x.com/a')).toBe('Fale com ou, tel,');
  });
});
