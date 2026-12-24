// Regras da tela Criar post: o modo pelo endereço, o que um link traz e o que cada modo manda à sua API.
import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, NOTHING_SEEN, dayHref, modeHref, parseMode, readArrival, redirectHref, toBriefing, videoRequest, withParams } from './modes';

const read = (search: string, seen = NOTHING_SEEN) => readArrival(new URLSearchParams(search), seen);

describe('modo e endereço', () => {
  it('o padrão é o post; um modo desconhecido cai nele', () => {
    expect(parseMode(null)).toBe('post');
    expect(parseMode('outro')).toBe('post');
    expect(parseMode('roteiro')).toBe('roteiro');
  });

  it('trocar de modo não mexe nos outros parâmetros', () => {
    expect(modeHref('data=2027-01-12&pos=2', 'pedir')).toBe('/?data=2027-01-12&pos=2&modo=pedir');
    expect(modeHref('data=2027-01-12&modo=pedir', 'post')).toBe('/?data=2027-01-12');
    expect(withParams('modo=roteiro&id=a', { id: null })).toBe('/?modo=roteiro');
    expect(modeHref('', 'post')).toBe('/');
  });

  it('o post salvo leva o dia para o endereço, tira o texto do link e mantém o modo da tela', () => {
    expect(dayHref('tema=x&objetivo=y&auto=1', '2027-01-12', 1)).toBe('/?data=2027-01-12&pos=1');
    expect(dayHref('modo=pedir', '2027-01-12', 2)).toBe('/?modo=pedir&data=2027-01-12&pos=2');
  });

  it('as telas antigas redirecionam levando os parâmetros', () => {
    expect(redirectHref('pedir', {})).toBe('/?modo=pedir');
    expect(redirectHref('pedir', { objetivo: 'Dois reels', formato: 'reel' })).toBe('/?objetivo=Dois+reels&formato=reel&modo=pedir');
    expect(redirectHref('roteiro', { id: 'abc' })).toBe('/?id=abc&modo=roteiro');
    expect(redirectHref('roteiro', { pedido: 'Vídeo de 30s', modo: 'pedir', x: undefined })).toBe('/?pedido=V%C3%ADdeo+de+30s&modo=roteiro');
  });
});

describe('o que um link traz', () => {
  it('tema, objetivo e formato entram nos campos', () => {
    const a = read('modo=pedir&objetivo=Retomar&formato=reel');
    expect(a.mode).toBe('pedir');
    expect(a.draft).toEqual({ tema: null, objetivo: 'Retomar' });
    expect(a.formato).toBe('reel');
    expect(a.fresh).toBe(true);
  });

  it('o pedido de roteiro vira o tema', () => {
    expect(read('modo=roteiro&pedido=Vídeo sobre renovação').draft).toEqual({ tema: 'Vídeo sobre renovação', objetivo: null });
  });

  it('formato desconhecido fica vazio', () => {
    expect(read('objetivo=x&formato=banner').formato).toBe('');
  });

  it('trocar de modo com o mesmo link não repõe o texto por cima do que foi digitado', () => {
    const first = read('tema=Dia do Cliente');
    const again = read('tema=Dia do Cliente&modo=pedir', first.seen);
    expect(again.draft).toBeNull();
    expect(again.formato).toBeNull();
    expect(again.fresh).toBe(false);
  });

  it('um dia novo do calendário volta os campos ao que o dia tem; o mesmo dia não', () => {
    const first = read('data=2027-01-12');
    expect(first.draft).toEqual(EMPTY_DRAFT);
    expect(read('data=2027-01-12&modo=roteiro', first.seen).draft).toBeNull();
    expect(read('data=2027-01-12&pos=2', first.seen).draft).toEqual(EMPTY_DRAFT);
  });

  it('endereço sem nada não mexe no que está digitado', () => {
    const a = read('', read('tema=x').seen);
    expect(a).toMatchObject({ mode: 'post', draft: null, formato: null, fresh: false });
  });
});

describe('o que vai para as APIs', () => {
  const extras = { formato: '' as const, publico: ' ', prazo: '', observacoes: '' };

  it('só o tema já vale como objetivo do pedido', () => {
    expect(toBriefing(' Dia do Cliente ', '', extras)).toEqual({ objetivo: 'Dia do Cliente', tema: 'Dia do Cliente' });
  });

  it('objetivo sem tema não inventa tema; os extras preenchidos vão junto', () => {
    expect(toBriefing('', 'Gerar contatos', { ...extras, formato: 'feed', publico: 'contadores' })).toEqual({ objetivo: 'Gerar contatos', formato: 'feed', publico: 'contadores' });
  });

  it('o roteiro recebe o tema e o objetivo numa frase só', () => {
    expect(videoRequest('Vídeo de 30s.', 'vender')).toBe('Vídeo de 30s. Objetivo: vender');
    expect(videoRequest('Vídeo de 30s', '')).toBe('Vídeo de 30s');
    expect(videoRequest('', 'vender')).toBe('vender');
    expect(videoRequest(' ', '')).toBe('');
  });
});
