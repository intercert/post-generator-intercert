import { describe, expect, it } from 'vitest';
import {
  PROVISIONAL_MS,
  countOrNoData,
  describeRefresh,
  filterPosts,
  openingSentence,
  formatCount,
  formatRate,
  interactionRate,
  isProvisional,
  sortPosts,
  type InsightPostView
} from '@/lib/publishing/insights-view';
import type { InsightValues } from '@/lib/publishing/types';

const NOW = new Date('2026-12-20T12:00:00Z').getTime();
const nums = (over: Partial<InsightValues> = {}): InsightValues => ({ reach: 100, saved: 5, shares: 2, likes: 30, comments: 3, total_interactions: 40, ...over });

let n = 0;
const post = (valores: InsightValues | null, hoursAgo = 100, over: Partial<InsightPostView> = {}): InsightPostView => ({
  publicationId: `p${++n}`,
  date: '2026-12-10',
  slot: 1,
  publishedAt: new Date(NOW - hoursAgo * 3600 * 1000).toISOString(),
  legenda: 'Legenda',
  ultima: valores ? { collectedAt: new Date(NOW - 3600 * 1000).toISOString(), valores, aviso: null } : null,
  tentativa: null,
  ...over
});

describe('formatação (E03-REQ-04 na tela)', () => {
  it('nulo é "—" e zero verdadeiro é "0"', () => {
    expect(formatCount(null)).toBe('—');
    expect(formatCount(undefined)).toBe('—');
    expect(formatCount(0)).toBe('0');
    expect(formatCount(1234)).toBe((1234).toLocaleString('pt-BR'));
  });

  it('a taxa tem uma casa; sem número é "—"', () => {
    expect(formatRate(null)).toBe('—');
    expect(formatRate(40)).toBe(`${(40).toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%`);
    expect(formatRate(0)).toContain('0');
  });
});

describe('taxa de interação (E03-REQ-10)', () => {
  it('interações ÷ alcance, em %', () => {
    expect(interactionRate(nums({ reach: 200, total_interactions: 50 }))).toBe(25);
    expect(interactionRate(nums({ reach: 100, total_interactions: 0 }))).toBe(0);
  });

  it('sem um dos dois, ou com alcance 0, não há taxa', () => {
    expect(interactionRate(null)).toBeNull();
    expect(interactionRate(nums({ reach: null }))).toBeNull();
    expect(interactionRate(nums({ total_interactions: null }))).toBeNull();
    expect(interactionRate(nums({ reach: 0 }))).toBeNull();
  });
});

describe('provisório (E03-REQ-13)', () => {
  it('menos de 48 horas é provisório; 48 horas ou mais, não', () => {
    expect(isProvisional(new Date(NOW - 10 * 3600 * 1000).toISOString(), NOW)).toBe(true);
    expect(isProvisional(new Date(NOW - PROVISIONAL_MS + 1000).toISOString(), NOW)).toBe(true);
    expect(isProvisional(new Date(NOW - PROVISIONAL_MS).toISOString(), NOW)).toBe(false);
    expect(isProvisional(new Date(NOW - 3 * 24 * 3600 * 1000).toISOString(), NOW)).toBe(false);
  });
});

describe('ordenar (E03-REQ-10)', () => {
  const a = post(nums({ reach: 300, saved: 1 }), 10);
  const b = post(nums({ reach: 100, saved: 9, total_interactions: 90 }), 20);
  const c = post(nums({ reach: 200, saved: 5 }), 30);
  const semNumeros = post(null, 5);
  const todos = [a, b, c, semNumeros];

  it('por alcance, decrescente e crescente, com quem não tem número sempre no fim', () => {
    expect(sortPosts(todos, 'reach', 'desc').map((p) => p.publicationId)).toEqual([a, c, b, semNumeros].map((p) => p.publicationId));
    expect(sortPosts(todos, 'reach', 'asc').map((p) => p.publicationId)).toEqual([b, c, a, semNumeros].map((p) => p.publicationId));
  });

  it('por salvamentos', () => {
    expect(sortPosts(todos, 'saved', 'desc')[0]).toBe(b);
  });

  it('por taxa de interação: b (90%) vence', () => {
    expect(sortPosts(todos, 'rate', 'desc')[0]).toBe(b);
    expect(sortPosts(todos, 'rate', 'desc').at(-1)).toBe(semNumeros);
  });

  it('por data de publicação: mais novo primeiro por padrão', () => {
    expect(sortPosts(todos, 'publishedAt', 'desc').map((p) => p.publicationId)).toEqual([semNumeros, a, b, c].map((p) => p.publicationId));
    expect(sortPosts(todos, 'publishedAt', 'asc')[0]).toBe(c);
  });

  it('por data da coleta: sem coleta no fim', () => {
    expect(sortPosts(todos, 'collectedAt', 'asc').at(-1)).toBe(semNumeros);
  });

  it('um número nulo dentro de uma coleta também vai para o fim; zero ordena como zero', () => {
    const nulo = post(nums({ saved: null }));
    const zero = post(nums({ saved: 0 }));
    const um = post(nums({ saved: 1 }));
    expect(sortPosts([nulo, zero, um], 'saved', 'desc').map((p) => p.publicationId)).toEqual([um, zero, nulo].map((p) => p.publicationId));
    expect(sortPosts([nulo, zero, um], 'saved', 'asc').map((p) => p.publicationId)).toEqual([zero, um, nulo].map((p) => p.publicationId));
  });

  it('não altera a lista original', () => {
    const copia = [...todos];
    sortPosts(todos, 'reach', 'asc');
    expect(todos).toEqual(copia);
  });
});

describe('resumo do botão (E03-REQ-11)', () => {
  it('diz o que foi coletado, o que falhou, o que já estava em dia e o que ficou', () => {
    const text = describeRefresh({ coletadas: 3, falhas: 1, puladas: 2, adiadas: 4 });
    expect(text).toContain('3 posts atualizados');
    expect(text).toContain('1 falhou');
    expect(text).toContain('2 já estavam atualizados');
    expect(text).toContain('4 ficaram para o próximo clique');
  });

  it('singular e vazio', () => {
    expect(describeRefresh({ coletadas: 1, falhas: 0, puladas: 0, adiadas: 0 })).toBe('1 post atualizado.');
    expect(describeRefresh({ coletadas: 0, falhas: 0, puladas: 0, adiadas: 0 })).toContain('Nenhum post');
  });
});

describe('tela Posts: filtros (E15-REQ-16)', () => {
  const comNumeros = post(nums(), 100);
  const semNumeros = post(null, 100);
  const novo = post(nums(), 10);
  const falhou = post(null, 100, { tentativa: { collectedAt: new Date(NOW).toISOString(), ok: false, motivo: 'Meta recusou' } });
  const todos = [comNumeros, semNumeros, novo, falhou];

  it('"todos" devolve tudo sem mexer na lista', () => {
    const out = filterPosts(todos, 'todos', NOW);
    expect(out).toEqual(todos);
    expect(out).not.toBe(todos);
  });

  it('separa com números, sem números, provisórios e com falha', () => {
    expect(filterPosts(todos, 'com-numeros', NOW)).toEqual([comNumeros, novo]);
    expect(filterPosts(todos, 'sem-numeros', NOW)).toEqual([semNumeros, falhou]);
    expect(filterPosts(todos, 'provisorios', NOW)).toEqual([novo]);
    expect(filterPosts(todos, 'com-falha', NOW)).toEqual([falhou]);
  });
});

describe('tela Posts: sem dado nunca vira zero (E15-REQ-18)', () => {
  it('nulo é "sem dado" e zero verdadeiro é "0"', () => {
    expect(countOrNoData(null)).toBe('sem dado');
    expect(countOrNoData(undefined)).toBe('sem dado');
    expect(countOrNoData(0)).toBe('0');
    expect(countOrNoData(1234)).toBe((1234).toLocaleString('pt-BR'));
  });
});

describe('tela Posts: frase de abertura', () => {
  it('sem posts, convida a publicar', () => {
    expect(openingSentence([]).highlight).toContain('Nenhum post publicado');
  });

  it('com posts sem números, diz que ainda não coletou', () => {
    const o = openingSentence([post(null)]);
    expect(o.highlight).toBe('1 post publicado.');
    expect(o.rest).toContain('ainda não foram coletados');
  });

  it('cita o de maior alcance, e só ele', () => {
    const o = openingSentence([post(nums({ reach: 50 })), post(nums({ reach: 900 }), 100, { date: '2026-12-05' })]);
    expect(o.highlight).toBe('2 posts publicados.');
    expect(o.rest).toContain('05/12/2026');
    expect(o.rest).toContain((900).toLocaleString('pt-BR'));
  });
});
