import { describe, expect, it } from 'vitest';
import { clip, genericFields, presentTask, readDraftReview, readPostDraft, readReview, reviewView, summarizePost, whenLabel } from './inbox-view';

describe('clip', () => {
  it('não mexe no que cabe e corta o resto em espaço, com reticências', () => {
    expect(clip('curto')).toBe('curto');
    const long = 'palavra '.repeat(40);
    const out = clip(long, 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

describe('readPostDraft', () => {
  it('lê o texto de output.texto', () => {
    const d = readPostDraft({ texto: { titulo: ' T ', legenda: 'L', itens: ['a', '', 3, 'b'], hashtags: ['#x'] }, tema: 'Tema', formato: 'feed' });
    expect(d).toMatchObject({ titulo: 'T', legenda: 'L', itens: ['a', 'b'], hashtags: ['#x'], tema: 'Tema', formato: 'feed', data: null, slot: 1 });
  });
  it('aceita o texto na raiz e em "rascunho"', () => {
    expect(readPostDraft({ titulo: 'A', legenda: 'B' })).toMatchObject({ titulo: 'A', legenda: 'B' });
    expect(readPostDraft({ rascunho: { legenda: 'C' } }).legenda).toBe('C');
  });
  it('o que está fora do formato vira vazio, sem erro', () => {
    for (const bad of [null, undefined, 'texto', 42, [], { texto: 'x' }, { data: '2027-02-30' }]) {
      const d = readPostDraft(bad);
      expect(d.legenda).toBe('');
      expect(d.data).toBeNull();
    }
  });
  it('só aceita dia e posição válidos', () => {
    expect(readPostDraft({ data: '2027-01-12', slot: 2 })).toMatchObject({ data: '2027-01-12', slot: 2 });
    expect(readPostDraft({ data: '2027-01-12', slot: 9 }).slot).toBe(1);
  });
});

describe('parecer do Revisor', () => {
  const raw = {
    veredito: 'ajustar',
    parecer: 'Dois ajustes.',
    pontos: [
      { tipo: 'tom', gravidade: 'info', trecho: 'a', motivo: 'leve', sugestao: null },
      { tipo: 'promessa', gravidade: 'grave', trecho: 'garantido', motivo: 'promete demais', sugestao: 'possível' },
      { tipo: 'invalido', gravidade: 'grave', trecho: '', motivo: 'x', sugestao: null },
      { tipo: 'tom', gravidade: 'grave', trecho: '', motivo: '', sugestao: null }
    ]
  };

  it('descarta pontos inválidos e exige um veredito', () => {
    const r = readReview(raw)!;
    expect(r.pontos).toHaveLength(2);
    expect(readReview({ pontos: [] })).toBeNull();
    expect(readReview({ veredito: 'talvez' })).toBeNull();
    expect(readReview('texto')).toBeNull();
  });

  it('mostra com rótulos em português e o mais grave primeiro', () => {
    const v = reviewView(readReview(raw)!);
    expect(v.vereditoRotulo).toBe('Ajustar');
    expect(v.pontos.map((p) => p.gravidade)).toEqual(['grave', 'info']);
    expect(v.pontos[0]).toMatchObject({ gravidadeRotulo: 'Grave', tipoRotulo: 'Promessa', sugestao: 'possível' });
    expect(v.contagem).toBe('1 grave · 1 informação');
  });

  it('acompanha o rascunho em "parecer" ou "revisao"', () => {
    expect(readDraftReview({ parecer: raw })?.veredito).toBe('ajustar');
    expect(readDraftReview({ revisao: raw })?.veredito).toBe('ajustar');
    expect(readDraftReview({})).toBeNull();
  });
});

describe('summarizePost', () => {
  it('une o começo da legenda e o veredito', () => {
    const d = readPostDraft({ texto: { legenda: 'Renove online.' } });
    const r = readReview({ veredito: 'revisar', pontos: [{ tipo: 'tom', gravidade: 'grave', trecho: '', motivo: 'm', sugestao: null }], parecer: '' });
    expect(summarizePost(d, r)).toBe('Renove online. · Revisor: Revisar (1 ponto)');
    expect(summarizePost(d, null)).toBe('Renove online. · Sem parecer do Revisor');
    expect(summarizePost(readPostDraft(null), null)).toContain('Rascunho sem texto.');
  });
  it('é curto mesmo com legenda enorme', () => {
    const d = readPostDraft({ texto: { legenda: 'palavra '.repeat(300) } });
    expect(summarizePost(d, null).length).toBeLessThanOrEqual(190);
  });
});

describe('presentTask', () => {
  it('revisão mostra só o parecer', () => {
    const p = presentTask('revisao', 'Revisão do post', { veredito: 'ok', pontos: [], parecer: 'Tudo certo.' });
    expect(p.conteudo.revisao?.vereditoRotulo).toBe('OK');
    expect(p.resumo).toContain('Revisor: OK');
    expect(p.editavel).toBeNull();
  });
  it('pauta lista as propostas, uma por linha', () => {
    const p = presentTask('pauta', 'Pauta de janeiro', { propostas: [{ date: '2027-01-12', tema: 'A', formato: 'reels' }, { date: '2027-01-20', tema: 'B' }] });
    expect(p.conteudo.campos[0].rotulo).toBe('Posts propostos (2)');
    expect(p.conteudo.campos[0].valor).toBe('• 12 de janeiro · A · (Reel)\n• 20 de janeiro · B');
    expect(p.editavel).toBeNull();
  });
  it('plano e output estranho viram campos simples, sem erro', () => {
    expect(presentTask('plano', 'Plano', { objetivo: 'Crescer', passos: ['um', 'dois'], interno: { x: 1 } }).conteudo.campos).toEqual([
      { rotulo: 'Objetivo', valor: 'Crescer' },
      { rotulo: 'Passos', valor: '• um\n• dois' }
    ]);
    expect(presentTask('plano', 'Plano vazio', null).resumo).toBe('Plano vazio');
    expect(genericFields('só texto')).toEqual([{ rotulo: 'Resultado', valor: 'só texto' }]);
  });
});

describe('whenLabel', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  it('fala como gente', () => {
    expect(whenLabel('2026-12-17T11:59:40Z', now)).toBe('agora há pouco');
    expect(whenLabel('2026-12-17T11:55:00Z', now)).toBe('há 5 min');
    expect(whenLabel('2026-12-17T09:00:00Z', now)).toBe('há 3 h');
    expect(whenLabel('2026-12-16T09:00:00Z', now)).toBe('ontem');
    expect(whenLabel('2026-12-13T12:00:00Z', now)).toBe('há 4 dias');
    expect(whenLabel('nada', now)).toBe('');
  });
});

describe('formato gravado pelo coordenador de Pedidos', () => {
  it('lê o parecer em { postTaskId, review } e leva o tema ao Criar post', async () => {
    const { presentTask } = await import('./inbox-view');
    const review = { veredito: 'ajustar', pontos: [], parecer: 'Ajuste o tom.', ia: { usada: false, provider: null, model: null, aviso: null } };
    const out = presentTask('revisao', 'Revisar', { postTaskId: 't1', review });
    expect(out.conteudo.revisao).not.toBeNull();
    const post = presentTask('post', 'Post', { titulo: 'Dia do cliente', legenda: 'Oi', tema: 'Dia do cliente & marca' });
    expect(post.href).toBe('/?tema=Dia%20do%20cliente%20%26%20marca');
  });
});
