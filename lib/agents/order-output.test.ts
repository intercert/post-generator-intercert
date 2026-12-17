import { describe, expect, it } from 'vitest';
import { createPostHref, plainTitle, readPostDraft, readReviewOutput } from './order-output';

describe('rascunho do Redator', () => {
  it('lê o que o Redator gravou e ignora o que não é texto', () => {
    const draft = readPostDraft({ tema: 'T', formato: 'story', formatoId: 'instagram-story', layout: 'cartao', titulo: 'A **B**', legenda: 'L #x', hashtags: ['#x', 3], itens: ['a', null], cta: 7 });
    expect(draft).toMatchObject({ tema: 'T', formato: 'story', titulo: 'A **B**', hashtags: ['#x'], itens: ['a'], cta: '', eyebrow: '' });
  });

  it('o que não parece um rascunho é nulo', () => {
    for (const v of [null, undefined, 'x', [], {}, { tema: 'só tema' }]) expect(readPostDraft(v)).toBeNull();
  });
});

describe('parecer do Revisor', () => {
  const ok = { postTaskId: 'p1', review: { veredito: 'ajustar', parecer: 'Ajuste.', ia: { usada: true, provider: 'gemini', model: 'm', aviso: null }, pontos: [{ tipo: 'tom', gravidade: 'atencao', trecho: 'x', motivo: 'Genérico.', sugestao: 'y' }, { tipo: 'invento', gravidade: 'grave', motivo: 'z' }, { tipo: 'tom', gravidade: 'grave', motivo: '' }] } };

  it('lê o parecer e descarta pontos inventados ou sem motivo', () => {
    const r = readReviewOutput(ok);
    expect(r?.postTaskId).toBe('p1');
    expect(r?.review).toMatchObject({ veredito: 'ajustar', parecer: 'Ajuste.', ia: { usada: true, provider: 'gemini' } });
    expect(r?.review.pontos).toEqual([{ tipo: 'tom', gravidade: 'atencao', trecho: 'x', motivo: 'Genérico.', sugestao: 'y' }]);
  });

  it('veredito desconhecido ou saída vazia é nulo', () => {
    expect(readReviewOutput({ review: { veredito: 'talvez' } })).toBeNull();
    expect(readReviewOutput(null)).toBeNull();
  });
});

describe('Abrir no Criar post', () => {
  it('leva o tema e o direcionamento como a tela já aceita', () => {
    expect(createPostHref({ tema: 'Dia do Cliente', titulo: 'x' }, 'Engajar os seguidores')).toBe('/?tema=Dia+do+Cliente&objetivo=Engajar+os+seguidores');
  });

  it('sem tema usa o título sem as marcas, escapa o que precisa e corta o excesso', () => {
    expect(createPostHref({ tema: '', titulo: 'Cuidar de **você** & nós' })).toBe('/?tema=Cuidar+de+voc%C3%AA+%26+n%C3%B3s');
    expect(new URLSearchParams(createPostHref({ tema: 'x'.repeat(900), titulo: '' }).slice(2)).get('tema')).toHaveLength(300);
    expect(createPostHref({ tema: '', titulo: '' })).toBe('/');
    expect(plainTitle('a **b** c')).toBe('a b c');
  });
});
