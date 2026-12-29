import { describe, expect, it } from 'vitest';
import {
  FEW_VIEWERS_MOTIVO,
  describeStoriesRefresh,
  emptyStoryValues,
  hasNavigation,
  isFewViewersMotivo,
  storyStatus,
  summarizeStories,
  type StoryValues,
  type StoryView
} from '@/lib/publishing/stories-view';

const values = (over: Partial<StoryValues> = {}): StoryValues => ({ ...emptyStoryValues(), ...over });
let n = 0;
const story = (over: Partial<StoryView> = {}): StoryView => ({
  id: `s${++n}`,
  tipo: 'imagem',
  permalink: null,
  miniatura: null,
  legenda: null,
  publicadoEm: '2026-12-15T10:00:00.000Z',
  expiraEm: '2026-12-16T10:00:00.000Z',
  expirado: true,
  ultima: null,
  tentativa: null,
  serie: [],
  ...over
});
const withNumbers = (v: Partial<StoryValues>) =>
  story({ ultima: { collectedAt: '2026-12-16T09:00:00.000Z', valores: values(v), aviso: null }, tentativa: { collectedAt: '2026-12-16T09:00:00.000Z', ok: true, motivo: null } });

describe('situação do story', () => {
  it('com números, poucos espectadores, sem números e aguardando', () => {
    expect(storyStatus(withNumbers({ reach: 10 }))).toBe('numeros');
    expect(storyStatus(story({ tentativa: { collectedAt: 'x', ok: false, motivo: FEW_VIEWERS_MOTIVO } }))).toBe('poucos-espectadores');
    expect(storyStatus(story({ tentativa: { collectedAt: 'x', ok: false, motivo: 'A Meta recusou o pedido.' } }))).toBe('sem-numeros');
    expect(storyStatus(story())).toBe('aguardando');
  });

  it('uma coleta ruim depois de uma boa não apaga os números já coletados', () => {
    const s = withNumbers({ reach: 10 });
    s.tentativa = { collectedAt: 'depois', ok: false, motivo: 'A Meta recusou o pedido.' };
    expect(storyStatus(s)).toBe('numeros');
  });

  it('reconhece o motivo de poucos espectadores', () => {
    expect(isFewViewersMotivo(FEW_VIEWERS_MOTIVO)).toBe(true);
    expect(isFewViewersMotivo('Erro interno')).toBe(false);
    expect(isFewViewersMotivo(null)).toBe(false);
  });

  it('a navegação só existe quando a Meta deu algum número dela', () => {
    expect(hasNavigation(values({ reach: 5 }))).toBe(false);
    expect(hasNavigation(values({ exits: 0 }))).toBe(true);
    expect(hasNavigation(null)).toBe(false);
  });
});

describe('resumo dos stories', () => {
  it('sem stories: tudo nulo, nada de zero inventado', () => {
    expect(summarizeStories([])).toEqual({ count: 0, withNumbers: 0, poucosEspectadores: 0, semNumeros: 0, reachAverage: null, exitRate: null, replies: null, bestId: null });
  });

  it('quantidade, alcance médio, taxa de saída e respostas', () => {
    const a = withNumbers({ reach: 100, exits: 10, replies: 4 });
    const b = withNumbers({ reach: 300, exits: 20, replies: 9 });
    const s = summarizeStories([a, b]);
    expect(s).toMatchObject({ count: 2, withNumbers: 2, reachAverage: 200, exitRate: 7.5, replies: 13, bestId: b.id });
  });

  it('número que a Meta não deu fica de fora das contas, em vez de virar zero', () => {
    const a = withNumbers({ reach: 100, exits: 10, replies: 2 });
    const b = withNumbers({ reach: 200 }); // sem saídas nem respostas
    const c = story(); // sem coleta
    const s = summarizeStories([a, b, c]);
    expect(s.count).toBe(3);
    expect(s.withNumbers).toBe(2);
    expect(s.reachAverage).toBe(150);
    expect(s.exitRate).toBe(10); // só o story que tem alcance e saídas
    expect(s.replies).toBe(2);
  });

  it('conta os que ficaram sem números e os de poucos espectadores', () => {
    const few = story({ tentativa: { collectedAt: 'x', ok: false, motivo: FEW_VIEWERS_MOTIVO } });
    const failed = story({ tentativa: { collectedAt: 'x', ok: false, motivo: 'erro' } });
    expect(summarizeStories([few, failed, withNumbers({ reach: 5 })])).toMatchObject({ poucosEspectadores: 1, semNumeros: 1, withNumbers: 1 });
  });

  it('zero respostas de verdade soma zero, mas ninguém "ganha" o destaque', () => {
    const s = summarizeStories([withNumbers({ reach: 10, replies: 0 })]);
    expect(s.replies).toBe(0);
    expect(s.bestId).toBeNull();
  });

  it('alcance zero não entra na taxa de saída (evita dividir por zero)', () => {
    expect(summarizeStories([withNumbers({ reach: 0, exits: 0 })]).exitRate).toBeNull();
  });
});

describe('texto do botão', () => {
  const base = { listados: 0, coletadas: 0, falhas: 0, poucosEspectadores: 0, puladas: 0, adiadas: 0, expirados: 0, contasComProblema: 0 };
  it('sem stories ativos', () => {
    expect(describeStoriesRefresh(base)).toContain('Nenhum story ativo');
  });
  it('não esconde falhas, poucos espectadores nem problema na conta', () => {
    const text = describeStoriesRefresh({ ...base, listados: 4, coletadas: 1, falhas: 1, poucosEspectadores: 2, contasComProblema: 1 });
    expect(text).toContain('1 story atualizado');
    expect(text).toContain('2 com poucos espectadores');
    expect(text).toContain('1 falhou');
    expect(text).toContain('Ajustes > Instagram');
  });
});
