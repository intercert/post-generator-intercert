import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { cleanText, monthPrefix, parseClientName, parseProfileInput, slugify, uniqueSlug } from './clients';

const errorOf = (fn: () => unknown): ApiError => {
  try {
    fn();
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error('não lançou erro');
};

describe('slugify e uniqueSlug', () => {
  it('tira acento, símbolo e pontas', () => {
    expect(slugify('  Padaria Pão & Cia.  ')).toBe('padaria-pao-cia');
    expect(slugify('Óticas São João')).toBe('oticas-sao-joao');
  });

  it('nome só com símbolos vira "cliente"', () => {
    expect(slugify('!!!')).toBe('cliente');
  });

  it('respeita o tamanho máximo, deixando espaço para o sufixo', () => {
    expect(slugify('a'.repeat(200)).length).toBeLessThanOrEqual(74);
  });

  it('colisão: acrescenta -2, -3 até achar um livre', () => {
    expect(uniqueSlug('ana', [])).toBe('ana');
    expect(uniqueSlug('ana', ['ana'])).toBe('ana-2');
    expect(uniqueSlug('ana', ['ana', 'ana-2', 'ana-3'])).toBe('ana-4');
    expect(uniqueSlug('ana', ['ana-2'])).toBe('ana');
  });
});

describe('parseClientName', () => {
  it('limpa espaços e devolve o nome', () => {
    expect(parseClientName('  Clínica   Sorriso ')).toBe('Clínica Sorriso');
  });

  it('recusa vazio, tipo errado e nome comprido demais', () => {
    expect(errorOf(() => parseClientName('   ')).status).toBe(400);
    expect(errorOf(() => parseClientName(42)).status).toBe(400);
    expect(errorOf(() => parseClientName('x'.repeat(121))).message).toMatch(/no máximo 120/);
  });
});

describe('parseProfileInput', () => {
  it('só devolve os campos enviados', () => {
    expect(parseProfileInput({ responsavel: 'Ana' })).toEqual({ responsavel: 'Ana' });
    expect(parseProfileInput({})).toEqual({});
  });

  it('texto vazio ou null limpa o campo', () => {
    expect(parseProfileInput({ telefone: '   ', notas: null })).toEqual({ telefone: null, notas: null });
  });

  it('limpa o texto e mantém quebras de linha só nas notas', () => {
    const out = parseProfileInput({ responsavel: ' Ana \n Souza ', notas: 'linha 1\r\n\r\n\r\n\r\nlinha  2\u0007' });
    expect(out.responsavel).toBe('Ana Souza');
    expect(out.notas).toBe('linha 1\n\nlinha 2');
  });

  it('normaliza o Instagram para o nome do perfil', () => {
    expect(parseProfileInput({ instagram: '@intercert.certificados' }).instagram).toBe('intercert.certificados');
    expect(parseProfileInput({ instagram: 'https://www.instagram.com/perfil_x/?hl=pt' }).instagram).toBe('perfil_x');
    expect(errorOf(() => parseProfileInput({ instagram: 'perfil com espaço' })).status).toBe(400);
  });

  it('valida o e-mail', () => {
    expect(parseProfileInput({ email: 'ana@exemplo.com.br' }).email).toBe('ana@exemplo.com.br');
    expect(errorOf(() => parseProfileInput({ email: 'sem-arroba' })).message).toMatch(/e-mail/);
  });

  it('site: assume https sem protocolo e recusa esquemas perigosos', () => {
    expect(parseProfileInput({ site: 'exemplo.com.br' }).site).toBe('https://exemplo.com.br');
    expect(parseProfileInput({ site: 'http://exemplo.com.br/a' }).site).toBe('http://exemplo.com.br/a');
    expect(errorOf(() => parseProfileInput({ site: 'javascript:alert(1)' })).status).toBe(400);
    expect(errorOf(() => parseProfileInput({ site: 'data:text/html,x' })).status).toBe(400);
    expect(errorOf(() => parseProfileInput({ site: 'ftp://exemplo.com' })).status).toBe(400);
  });

  it('respeita o limite de cada campo', () => {
    expect(errorOf(() => parseProfileInput({ responsavel: 'x'.repeat(121) })).message).toMatch(/120/);
    expect(errorOf(() => parseProfileInput({ notas: 'x'.repeat(5001) })).message).toMatch(/5000/);
  });

  it('recusa campo que não é texto e "ativo" que não é booleano', () => {
    expect(errorOf(() => parseProfileInput({ responsavel: 5 })).status).toBe(400);
    expect(errorOf(() => parseProfileInput({ ativo: 'sim' })).status).toBe(400);
    expect(parseProfileInput({ ativo: false })).toEqual({ ativo: false });
  });
});

describe('cleanText e monthPrefix', () => {
  it('troca controles por espaço e junta espaços', () => {
    expect(cleanText('a\u0000b\t c')).toBe('a b c');
  });

  it('prefixo do mês no fuso local', () => {
    expect(monthPrefix(new Date(2026, 11, 17))).toBe('2026-12');
    expect(monthPrefix(new Date(2026, 0, 3))).toBe('2026-01');
  });
});
