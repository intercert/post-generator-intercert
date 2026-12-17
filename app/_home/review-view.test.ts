import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReviewPoint } from '@/lib/agents/brand-review-types';
import { requestReview } from './review-request';
import { applySuggestion, buildReviewPost, canApplySuggestion, countsLine, orderPoints, parseReviewResponse, pointKey, reviewExtraOf } from './review-view';

const point = (patch: Partial<ReviewPoint> = {}): ReviewPoint => ({ tipo: 'portugues', gravidade: 'atencao', trecho: 'vc', motivo: 'Abreviação.', sugestao: 'você', ...patch });

describe('orderPoints e countsLine', () => {
  const lista = [point({ gravidade: 'info', motivo: 'a' }), point({ gravidade: 'grave', motivo: 'b' }), point({ gravidade: 'atencao', motivo: 'c' }), point({ gravidade: 'grave', motivo: 'd' })];

  it('ordena do mais grave ao mais leve, mantendo a ordem dentro da mesma gravidade, sem mexer na lista original', () => {
    expect(orderPoints(lista).map((p) => p.motivo)).toEqual(['b', 'd', 'c', 'a']);
    expect(lista.map((p) => p.motivo)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('resume as contagens em português, com singular e plural', () => {
    expect(countsLine(lista)).toBe('2 graves · 1 de atenção · 1 informação');
    expect(countsLine([point({ gravidade: 'info' }), point({ gravidade: 'info' })])).toBe('2 informações');
    expect(countsLine([])).toBe('');
  });
});

describe('aplicar sugestão', () => {
  it('troca só a primeira ocorrência do trecho na legenda', () => {
    const r = applySuggestion('Vc sabe que vc pode. #oi', point({ trecho: 'vc' }));
    expect(r).toEqual({ text: 'Vc sabe que você pode. #oi', applied: true });
  });

  it('troca no meio do texto sem mexer nas hashtags e quebras de linha', () => {
    const legenda = 'Linha um\n\nA gente fala com vc hoje.\n\n#a #b';
    expect(applySuggestion(legenda, point()).text).toBe('Linha um\n\nA gente fala com você hoje.\n\n#a #b');
  });

  it('sem sugestão, sem trecho ou com o trecho fora da legenda, devolve a legenda como está', () => {
    for (const p of [point({ sugestao: null }), point({ trecho: '' }), point({ trecho: 'não está aqui' })]) {
      expect(canApplySuggestion(p, 'Texto com vc.')).toBe(false);
      expect(applySuggestion('Texto com vc.', p)).toEqual({ text: 'Texto com vc.', applied: false });
    }
  });

  it('uma sugestão vazia (remover o trecho) é permitida pelo botão só quando o parecer a traz como texto', () => {
    // A rota nunca devolve sugestão vazia (vira nula); aqui o botão simplesmente não aparece
    expect(canApplySuggestion(point({ sugestao: null }), 'vc')).toBe(false);
  });

  it('a chave de um ponto muda com o tipo, o trecho e a sugestão', () => {
    expect(pointKey(point())).not.toBe(pointKey(point({ sugestao: 'você mesmo' })));
    expect(pointKey(point())).toBe(pointKey(point()));
  });
});

describe('pedido à rota', () => {
  it('monta o post com a legenda de agora e os textos da arte; sem eles, vazios', () => {
    const extra = reviewExtraOf({ eyebrow: 'DICA', subtitulo: 'Sub', itens: ['a', 2, 'b'], cta: 'Fale', legenda: 'ignorada', image_prompt: 'ignorado' });
    expect(extra).toEqual({ eyebrow: 'DICA', subtitulo: 'Sub', itens: ['a', 'b'], cta: 'Fale' });
    expect(buildReviewPost({ titulo: 'T', legenda: 'L editada', formatId: 'instagram-story', extra })).toEqual({
      titulo: 'T',
      legenda: 'L editada',
      subtitulo: 'Sub',
      eyebrow: 'DICA',
      itens: ['a', 'b'],
      cta: 'Fale',
      hashtags: [],
      formato: 'instagram-story'
    });
    expect(buildReviewPost({ titulo: 'T', legenda: 'L', formatId: 'f', extra: null })).toMatchObject({ subtitulo: '', eyebrow: '', itens: [], cta: '' });
    expect(reviewExtraOf(null)).toEqual({ eyebrow: '', subtitulo: '', itens: [], cta: '' });
  });
});

describe('parseReviewResponse', () => {
  const ia = { usada: true, provider: 'gemini', model: 'm', aviso: null };

  it('lê o parecer e descarta o ponto malformado em vez de mostrá-lo torto', () => {
    const review = parseReviewResponse({
      review: {
        veredito: 'ajustar',
        parecer: '1 ponto para ajustar.',
        ia,
        pontos: [point(), { tipo: 'cor', gravidade: 'grave', trecho: 'x', motivo: 'y' }, { tipo: 'tom', gravidade: 'alta', trecho: 'x', motivo: 'y' }, { tipo: 'tom', gravidade: 'info', trecho: 'x', motivo: ' ' }, 'solto', point({ sugestao: null, trecho: '' })]
      }
    });
    expect(review.veredito).toBe('ajustar');
    expect(review.pontos).toHaveLength(2);
    expect(review.pontos[1]).toMatchObject({ trecho: '', sugestao: null });
    expect(review.ia).toEqual(ia);
  });

  it('lança erro claro quando a resposta não tem veredito válido ou lista', () => {
    for (const bad of [null, {}, { review: null }, { review: { veredito: 'talvez', pontos: [] } }, { review: { veredito: 'ok' } }]) {
      expect(() => parseReviewResponse(bad)).toThrow('incompleta');
    }
  });

  it('nenhuma chave de API passa para a tela: só os campos do parecer são lidos', () => {
    const review = parseReviewResponse({ review: { veredito: 'ok', pontos: [], ia: { ...ia, apiKey: 'sk-segredo' }, apiKey: 'sk-segredo' }, apiKey: 'sk-segredo' });
    expect(JSON.stringify(review)).not.toContain('sk-segredo');
  });
});

describe('requestReview', () => {
  afterEach(() => vi.unstubAllGlobals());

  const keepAlive = (body: unknown) => new Response('   ' + JSON.stringify(body), { status: 200 });

  it('manda o post para a rota e lê o parecer que vem depois dos espaços de keep-alive', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      void url;
      void init;
      return keepAlive({ review: { veredito: 'ok', pontos: [], parecer: 'Nada a ajustar no texto.', ia: { usada: false, provider: null, model: null, aviso: 'sem IA' } } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const post = buildReviewPost({ titulo: 'T', legenda: 'L', formatId: 'instagram-feed-quadrado', extra: null });
    const review = await requestReview(post);
    expect(review.veredito).toBe('ok');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/agentes/revisor-marca');
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sent).toEqual({ post });
  });

  it('o erro que a rota põe no corpo (com status 200) vira erro na tela', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => keepAlive({ error: 'Modelo de IA inválido.' })));
    await expect(requestReview(buildReviewPost({ titulo: 'T', legenda: 'L', formatId: 'f', extra: null }))).rejects.toThrow('Modelo de IA inválido.');
  });

  it('resposta fora do formato lança erro em vez de mostrar um cartão torto', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => keepAlive({ qualquer: 'coisa' })));
    await expect(requestReview(buildReviewPost({ titulo: 'T', legenda: 'L', formatId: 'f', extra: null }))).rejects.toThrow('incompleta');
  });
});
